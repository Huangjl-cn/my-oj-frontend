import message from "@arco-design/web-vue/es/message";
import { computed, reactive, ref } from "vue";

import { onRealtime } from "@/composables/useRealtime";
import {
  ChatError,
  ChatMessage,
  ChatReaction,
  ChatUnread,
  Conversation,
  fetchConversation,
  fetchConversations,
  fetchMessages,
  fetchUnread,
  isAfter,
  loadDraft,
  markConversationRead,
  mergeMessages,
  newClientId,
  normalizeMessage,
  openConversationWith,
  normalizeReactions,
  postMessage,
  reactToMessage,
  recallChatMessage,
  removeConversation,
  saveDraft,
  sortConversations,
  toggleReaction,
  unreadBadge,
  updateConversationSetting,
} from "@/services/chat";
import { uploadImage } from "@/services/image";
import type { ChatMessageVO, ChatReactionVO } from "../../generated";

/**
 * 聊天的数据（整个页面一份）：侧栏的未读、会话列表、每个会话加载过的消息。
 * App.vue 在登录后调 initChat、退出时调 resetChat；推送事件在这里统一处理。
 * 侧栏的未读在本地加减（来消息加一、读了减掉），只有登录、重连没续上、会话变了时才问后端（/chat/unread）。
 */

export const PAGE_SIZE = 30;

type Thread = {
  items: ChatMessage[];
  hasMore: boolean;
  loading: boolean;
  loaded: boolean;
  error: string;
};

const emptyUnread = (): ChatUnread => ({
  messages: 0,
  quiet: false,
  strangers: 0,
  friendRequests: 0,
  notifications: 0,
  mutedUntil: "",
  paused: false,
});

const unread = ref<ChatUnread>(emptyUnread());
/**
 * 会话是不是普通的（不是陌生人消息、没免打扰）：侧栏的数字只算普通会话，知道了才能在本地加减。
 * 会话列表没加载时也要知道，所以单独记（列表、单个会话取回来时记下）
 */
type ConversationKind = Pick<Conversation, "state" | "muted">;
const kinds = new Map<string, ConversationKind>();
const conversations = ref<Conversation[]>([]);
const conversationsLoaded = ref(false);
const conversationsLoading = ref(false);
const conversationsError = ref("");
const threads = reactive(new Map<string, Thread>());
const activeId = ref("");
/** 撤回的消息原文，只在这次打开页面期间留着，给「重新编辑」用 */
const recalledTexts = reactive(new Map<string, string>());
/**
 * 这次打开页面后自己发的图（按 clientId）：原文件（没传上去时重传）、本地预览（发出去以后也用它显示，
 * 不用再从网上取一遍）、传好的地址
 */
type LocalImage = { file: File; preview: string; url: string };
const localImages = new Map<string, LocalImage>();
const me = ref("");
/** 每个会话没发出去的草稿（也存在 localStorage，刷新后还在） */
const drafts = reactive(new Map<string, string>());

let unreadTimer: number | undefined;
let readTimer: number | undefined;
let generation = 0;

const visible = () => document.visibilityState === "visible";

const toastError = (error: unknown, fallback: string) =>
  message.error(error instanceof Error ? error.message : fallback);

// ===== 未读 =====

const remember = (conversation: Conversation) =>
  kinds.set(conversation.id, {
    state: conversation.state,
    muted: conversation.muted,
  });

/** 侧栏数字能在本地加减：普通会话；陌生人消息和免打扰的算法不一样（小圆点、陌生人个数），问后端 */
const countsLocally = (id: string) => {
  const kind = kinds.get(id);
  return !!kind && kind.state !== "request" && !kind.muted;
};

/** 这个会话的未读变了 delta 条，侧栏跟着变 */
const addUnread = (id: string, delta: number) => {
  if (!delta) return;
  if (countsLocally(id)) {
    unread.value = {
      ...unread.value,
      messages: Math.max(0, unread.value.messages + delta),
    };
  } else {
    refreshUnread();
  }
};

/** 不认识的会话来了消息：取一次这个会话记下它是哪种（之后的消息就在本地算），侧栏这次问后端 */
const learnKind = async (id: string) => {
  const at = generation;
  try {
    const conversation = await fetchConversation(id);
    if (at === generation) remember(conversation);
  } catch {
    // 下次再取
  }
};

const refreshUnread = () => {
  window.clearTimeout(unreadTimer);
  unreadTimer = window.setTimeout(async () => {
    const at = generation;
    try {
      const value = await fetchUnread();
      if (at === generation) unread.value = value;
    } catch {
      // 红点拉不到不打扰人，下次事件再拉
    }
  }, 250);
};

// ===== 会话 =====

const conversationOf = (id: string) =>
  conversations.value.find((conversation) => conversation.id === id);

const upsertConversation = (conversation: Conversation) => {
  remember(conversation);
  const index = conversations.value.findIndex(
    (item) => item.id === conversation.id
  );
  if (index >= 0) conversations.value.splice(index, 1, conversation);
  else conversations.value.push(conversation);
};

const loadConversations = async () => {
  const at = generation;
  conversationsLoading.value = true;
  try {
    const list = await fetchConversations();
    if (at !== generation) return;
    conversations.value = list;
    list.forEach(remember);
    conversationsLoaded.value = true;
    conversationsError.value = "";
  } catch (error) {
    if (at === generation) {
      conversationsError.value =
        error instanceof Error ? error.message : "会话加载失败";
    }
  } finally {
    if (at === generation) conversationsLoading.value = false;
  }
};

const refreshConversation = async (id: string) => {
  const at = generation;
  try {
    const conversation = await fetchConversation(id);
    if (at === generation) upsertConversation(conversation);
    return conversation;
  } catch {
    return undefined;
  }
};

/** 打开和某个人的会话（没有就建），返回会话 id */
const openWith = async (userId: string) => {
  const conversation = await openConversationWith(userId);
  upsertConversation(conversation);
  return conversation.id;
};

const setPinned = async (id: string, pinned: boolean) => {
  try {
    await updateConversationSetting(id, { pinned });
    const conversation = conversationOf(id);
    if (conversation) conversation.pinned = pinned;
  } catch (error) {
    toastError(error, "设置失败");
  }
};

const setMuted = async (id: string, muted: boolean) => {
  try {
    await updateConversationSetting(id, { muted });
    const conversation = conversationOf(id);
    if (conversation) conversation.muted = muted;
    const kind = kinds.get(id);
    if (kind) kind.muted = muted;
    refreshUnread();
  } catch (error) {
    toastError(error, "设置失败");
  }
};

/** 标为完成（收进「已完成」，同时读完）/ 移回消息列表 */
const setDone = async (id: string, done: boolean) => {
  const conversation = conversationOf(id);
  const before = conversation ? { ...conversation } : undefined;
  if (conversation) {
    conversation.done = done;
    if (done) conversation.unread = 0;
  }
  try {
    await updateConversationSetting(id, { done });
    refreshUnread();
    return true;
  } catch (error) {
    if (conversation && before) {
      conversation.done = before.done;
      conversation.unread = before.unread;
    }
    toastError(error, "设置失败");
    return false;
  }
};

const deleteConversation = async (id: string) => {
  await removeConversation(id);
  conversations.value = conversations.value.filter((item) => item.id !== id);
  threads.delete(id);
  refreshUnread();
};

// ===== 消息 =====

const threadOf = (id: string): Thread => {
  let thread = threads.get(id);
  if (!thread) {
    thread = {
      items: [],
      hasMore: false,
      loading: false,
      loaded: false,
      error: "",
    };
    threads.set(id, thread);
    thread = threads.get(id) as Thread;
  }
  return thread;
};

const loadLatest = async (id: string) => {
  const thread = threadOf(id);
  thread.loading = true;
  thread.error = "";
  try {
    const list = await fetchMessages(id, { limit: PAGE_SIZE });
    // 页面上还没发出去的留着
    thread.items = mergeMessages(
      thread.items.filter((item) => !item.id),
      list
    );
    thread.hasMore = list.length >= PAGE_SIZE;
    thread.loaded = true;
  } catch (error) {
    thread.error = error instanceof Error ? error.message : "消息加载失败";
  } finally {
    thread.loading = false;
  }
};

const loadOlder = async (id: string) => {
  const thread = threadOf(id);
  if (thread.loading || !thread.hasMore) return;
  const first = thread.items.find((item) => item.id);
  if (!first) return;
  thread.loading = true;
  try {
    const older = await fetchMessages(id, {
      beforeId: first.id,
      limit: PAGE_SIZE,
    });
    thread.items = mergeMessages(thread.items, older);
    thread.hasMore = older.length >= PAGE_SIZE;
  } catch (error) {
    toastError(error, "消息加载失败");
  } finally {
    thread.loading = false;
  }
};

/** 断线重连后补上漏掉的消息 */
const catchUp = async (id: string) => {
  const thread = threadOf(id);
  if (!thread.loaded) return loadLatest(id);
  const last = [...thread.items].reverse().find((item) => item.id);
  if (!last) return loadLatest(id);
  try {
    const newer = await fetchMessages(id, { afterId: last.id, limit: 50 });
    // 漏得太多就整页重拉
    if (newer.length >= 50) return loadLatest(id);
    thread.items = mergeMessages(thread.items, newer);
  } catch {
    // 下次 ready 再补
  }
};

/** 不是好友时，谁发了消息会改变状态（能不能接着发），以后端算的为准 */
const notePeerActivity = (conversation: Conversation) => {
  if (!["friend", "blocked", "gone"].includes(conversation.state)) {
    void refreshConversation(conversation.id);
  }
};

const applyMessage = (incoming: ChatMessage) => {
  const thread = threads.get(incoming.conversationId);
  if (thread?.loaded) thread.items = mergeMessages(thread.items, [incoming]);
  const conversation = conversationOf(incoming.conversationId);
  const mine = incoming.senderId === me.value;
  if (!conversation) {
    if (conversationsLoaded.value) {
      void refreshConversation(incoming.conversationId);
      // 列表里没有、刚冒出来的会话：数字问后端
      if (!mine) refreshUnread();
    } else if (mine) {
      // 别的标签页发的：后端把这个会话读完了，不知道原来有几条，问后端
      refreshUnread();
    } else if (countsLocally(incoming.conversationId)) {
      addUnread(incoming.conversationId, 1);
    } else {
      void learnKind(incoming.conversationId);
      refreshUnread();
    }
    return;
  }
  const lastId = conversation.lastMessage?.id ?? "";
  if (!lastId || !incoming.id || !isAfter(lastId, incoming.id)) {
    conversation.lastMessage = incoming;
    conversation.lastMessageTime = incoming.createTime;
    // 有新消息就不算完成了（后端也这么算），回到消息列表
    if (incoming.id) conversation.done = false;
  }
  if (mine) {
    // 发出去的时候后端把我的已读挪到这一条：这个会话之前没读的也都算读了，之后不用再标已读
    if (incoming.id && isAfter(incoming.id, conversation.lastReadId)) {
      conversation.lastReadId = incoming.id;
      const cleared = conversation.unread;
      conversation.unread = 0;
      addUnread(conversation.id, -cleared);
    }
  } else if (
    incoming.id &&
    isAfter(incoming.id, conversation.lastReadId) &&
    !(activeId.value === conversation.id && visible())
  ) {
    conversation.unread += 1;
    addUnread(conversation.id, 1);
  }
  notePeerActivity(conversation);
};

const pendingMessage = (
  id: string,
  type: "text" | "sticker" | "image",
  content: string
): ChatMessage => ({
  id: "",
  conversationId: id,
  senderId: me.value,
  type,
  content,
  card: null,
  image:
    type === "image" ? { url: "", width: 0, height: 0, expired: false } : null,
  recalled: false,
  removed: false,
  reactions: [],
  clientId: newClientId(),
  createTime: new Date().toISOString(),
  status: "sending",
});

/**
 * 同一个会话里按点发送的顺序一条条发：图片要先传，不排队的话后选的小图、后打的字可能先发出去。
 * deliver 自己接住错误，前一条失败不影响后面的
 */
const queues = new Map<string, Promise<void>>();
const enqueue = (id: string, task: () => Promise<void>) => {
  const next = (queues.get(id) ?? Promise.resolve())
    .catch(() => undefined)
    .then(task);
  queues.set(id, next);
  return next;
};

const send = async (id: string, content: string) => {
  const thread = threadOf(id);
  const pending = pendingMessage(id, "text", content);
  thread.items = mergeMessages(thread.items, [pending]);
  await enqueue(id, () => deliver(id, pending));
};

/** 发 OJ 表情 */
const sendSticker = async (id: string, key: string) => {
  const thread = threadOf(id);
  const pending = pendingMessage(id, "sticker", key);
  thread.items = mergeMessages(thread.items, [pending]);
  await enqueue(id, () => deliver(id, pending));
};

/** 发一张图：先显示本地预览，传好再发；一张图一条消息 */
const sendImage = async (id: string, file: File) => {
  const thread = threadOf(id);
  const pending = pendingMessage(id, "image", "");
  localImages.set(pending.clientId, {
    file,
    preview: URL.createObjectURL(file),
    url: "",
  });
  thread.items = mergeMessages(thread.items, [pending]);
  await enqueue(id, () => deliver(id, pending));
};

/** 本页发的图的本地预览；不是本页发的为空 */
const localPreviewOf = (clientId: string) =>
  (clientId && localImages.get(clientId)?.preview) || "";

/** 要发的内容；图片先传（重发时传过的不再传） */
const bodyOf = async (pending: ChatMessage) => {
  if (pending.type === "sticker") return { sticker: pending.content };
  if (pending.type !== "image") return { content: pending.content };
  const local = localImages.get(pending.clientId);
  if (!local) throw new Error("图片没了，删掉再发一次");
  if (!local.url) local.url = await uploadImage(local.file, "chat");
  return { image: local.url };
};

const forgetImage = (clientId: string) => {
  const local = localImages.get(clientId);
  if (!local) return;
  URL.revokeObjectURL(local.preview);
  localImages.delete(clientId);
};

const deliver = async (id: string, pending: ChatMessage) => {
  const thread = threadOf(id);
  try {
    const sent = await postMessage(id, pending.clientId, await bodyOf(pending));
    thread.items = mergeMessages(thread.items, [sent]);
    applyMessage(sent);
  } catch (error) {
    thread.items = thread.items.map((item) =>
      item.clientId === pending.clientId ? { ...item, status: "failed" } : item
    );
    toastError(error, "发送失败");
    // 被拒多半是状态变了（对方拉黑、改了设置、自己已经发过一条）
    if (error instanceof ChatError) void refreshConversation(id);
  }
};

/** 别处发出去的消息（分享的卡片）：先放进会话，不等推送 */
const receive = (sent: ChatMessage) => {
  const thread = threadOf(sent.conversationId);
  thread.items = mergeMessages(thread.items, [sent]);
  applyMessage(sent);
};

const retry = async (id: string, clientId: string) => {
  const thread = threadOf(id);
  const failed = thread.items.find((item) => item.clientId === clientId);
  if (!failed || failed.id) return;
  thread.items = thread.items.map((item) =>
    item.clientId === clientId ? { ...item, status: "sending" } : item
  );
  await deliver(id, { ...failed, status: "sending" });
};

/** 去掉一条没发出去的 */
const discard = (id: string, clientId: string) => {
  forgetImage(clientId);
  const thread = threadOf(id);
  thread.items = thread.items.filter(
    (item) => item.id || item.clientId !== clientId
  );
};

/** 撤回，或者管理员因举报删掉（removed） */
const applyRecall = (
  conversationId: string,
  messageId: string,
  removed = false
) => {
  const gone = (item: ChatMessage): ChatMessage => ({
    ...item,
    recalled: true,
    removed: removed || item.removed,
    content: "",
    card: null,
    image: null,
    reactions: [],
  });
  const thread = threads.get(conversationId);
  if (thread) {
    thread.items = thread.items.map((item) =>
      item.id === messageId ? gone(item) : item
    );
  }
  const conversation = conversationOf(conversationId);
  if (conversation?.lastMessage?.id === messageId) {
    conversation.lastMessage = gone(conversation.lastMessage);
  }
};

const applyReactions = (
  conversationId: string,
  messageId: string,
  reactions: ChatReaction[]
) => {
  const thread = threads.get(conversationId);
  if (!thread) return;
  thread.items = thread.items.map((item) =>
    item.id === messageId && !item.recalled ? { ...item, reactions } : item
  );
};

/** 点一个表情回应：先在页面上改（每人一个，点自己的是取消），失败就改回去 */
const react = async (
  conversationId: string,
  target: ChatMessage,
  emoji: string
) => {
  if (!target.id) return;
  const before = target.reactions;
  const next = toggleReaction(before, me.value, emoji);
  applyReactions(conversationId, target.id, next.reactions);
  try {
    const saved = await reactToMessage(target.id, next.emoji);
    applyReactions(conversationId, target.id, saved);
  } catch (error) {
    applyReactions(conversationId, target.id, before);
    toastError(error, "回应失败");
  }
};

const recall = async (conversationId: string, target: ChatMessage) => {
  try {
    await recallChatMessage(target.id);
    // 文字才能「重新编辑」；卡片撤回了就没了
    if (target.type === "text") recalledTexts.set(target.id, target.content);
    applyRecall(conversationId, target.id);
  } catch (error) {
    toastError(error, "撤回失败");
  }
};

/** 正在看这个会话（页面在前台）时，把最后一条标成已读 */
const markRead = (id: string) => {
  window.clearTimeout(readTimer);
  readTimer = window.setTimeout(async () => {
    if (activeId.value !== id || !visible()) return;
    const conversation = conversationOf(id);
    const thread = threads.get(id);
    const last = thread
      ? [...thread.items].reverse().find((item) => item.id)
      : undefined;
    if (!conversation || !last) return;
    if (!isAfter(last.id, conversation.lastReadId) && !conversation.unread) {
      return;
    }
    const cleared = conversation.unread;
    conversation.unread = 0;
    conversation.lastReadId = last.id;
    addUnread(id, -cleared);
    try {
      await markConversationRead(id, last.id);
    } catch {
      // 下次再标
    }
  }, 300);
};

// ===== 草稿 =====

/** 读草稿不改状态（列表渲染时也会调用）；改了的草稿都写进 drafts，列表跟着变 */
const draftOf = (id: string) => {
  if (drafts.has(id)) return drafts.get(id) ?? "";
  return me.value ? loadDraft(me.value, id) : "";
};

const setDraft = (id: string, value: string) => {
  drafts.set(id, value);
  if (me.value) saveDraft(me.value, id, value);
};

// ===== 推送 =====

let unsubscribe: Array<() => void> = [];

const subscribe = () => {
  if (unsubscribe.length) return;
  unsubscribe = [
    onRealtime("ready", () => {
      refreshUnread();
      if (conversationsLoaded.value) void loadConversations();
      const active = activeId.value;
      if (active) void catchUp(active).then(() => markRead(active));
    }),
    onRealtime("message", (data) => {
      const incoming = normalizeMessage(data as ChatMessageVO);
      applyMessage(incoming);
      if (incoming.conversationId === activeId.value) markRead(activeId.value);
    }),
    onRealtime("recall", (data) => {
      const { conversationId, messageId, removed } = (data ?? {}) as Record<
        string,
        unknown
      >;
      applyRecall(String(conversationId), String(messageId), removed === true);
      refreshUnread();
    }),
    onRealtime("reaction", (data) => {
      const { conversationId, messageId, reactions } = (data ?? {}) as Record<
        string,
        unknown
      >;
      applyReactions(
        String(conversationId),
        String(messageId),
        normalizeReactions(reactions as ChatReactionVO[])
      );
    }),
    onRealtime("read", (data) => {
      const { conversationId, lastReadId } = (data ?? {}) as Record<
        string,
        unknown
      >;
      const conversation = conversationOf(String(conversationId));
      if (conversation) {
        // 自己标的已读推回来时已经是 0 了，不会再减
        const cleared = conversation.unread;
        conversation.unread = 0;
        if (isAfter(String(lastReadId), conversation.lastReadId)) {
          conversation.lastReadId = String(lastReadId);
        }
        addUnread(conversation.id, -cleared);
      } else {
        refreshUnread();
      }
    }),
    onRealtime("conversation", (data) => {
      const { conversationId } = (data ?? {}) as Record<string, unknown>;
      kinds.delete(String(conversationId));
      if (conversationsLoaded.value) void loadConversations();
      refreshUnread();
    }),
    onRealtime("friend", () => {
      // 好友关系变了，会话是不是陌生人消息也跟着变
      kinds.clear();
      if (conversationsLoaded.value) void loadConversations();
      refreshUnread();
    }),
    // 通知的数字由 useNotifications 在本地加减
  ];
};

/** 登录后（换账号也算）调用 */
export function initChat(userId: string) {
  if (me.value === userId) return;
  resetChat();
  me.value = userId;
  subscribe();
  refreshUnread();
}

/** 退出登录 */
export function resetChat() {
  generation += 1;
  window.clearTimeout(unreadTimer);
  window.clearTimeout(readTimer);
  unsubscribe.forEach((off) => off());
  unsubscribe = [];
  me.value = "";
  unread.value = emptyUnread();
  kinds.clear();
  conversations.value = [];
  conversationsLoaded.value = false;
  conversationsError.value = "";
  threads.clear();
  recalledTexts.clear();
  [...localImages.keys()].forEach(forgetImage);
  queues.clear();
  drafts.clear();
  activeId.value = "";
}

const badge = computed(() => unreadBadge(unread.value));
/** 我因为被举报受的限制（输入框按它锁） */
const restriction = computed(() => ({
  mutedUntil: unread.value.mutedUntil,
  paused: unread.value.paused,
}));
const sorted = computed(() => sortConversations(conversations.value));

export function useChat() {
  return {
    me,
    unread,
    badge,
    restriction,
    conversations: sorted,
    conversationsLoaded,
    conversationsLoading,
    conversationsError,
    activeId,
    recalledTexts,
    threadOf,
    conversationOf,
    loadConversations,
    refreshConversation,
    refreshUnread,
    openWith,
    setPinned,
    setMuted,
    setDone,
    deleteConversation,
    loadLatest,
    loadOlder,
    catchUp,
    send,
    sendSticker,
    sendImage,
    localPreviewOf,
    react,
    receive,
    retry,
    discard,
    recall,
    markRead,
    draftOf,
    setDraft,
  };
}
