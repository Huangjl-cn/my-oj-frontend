import {
  ChatControllerService,
  ChatImageVO,
  ChatMessageVO,
  ChatReactionVO,
  ChatUnreadVO,
  ChatUserVO,
  ConversationVO,
} from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import { cardPreview, ChatCard, normalizeChatCard } from "@/services/chatCards";
import { stickerPreview } from "@/services/stickers";

/**
 * 一对一聊天（后端 /chat/*，说明见后端仓库 docs/frontend/chat.md）：类型、整理后端数据、聊天窗口里的
 * 时间分隔 / 连发合并 / 未读分隔线、消息里的代码块和链接、草稿，以及接口封装。
 */

export type ChatUser = {
  id: string;
  userName: string;
  userAvatar: string;
  userProfile: string;
  userRole: string;
};

/**
 * friend 好友 / open 不是好友、两边都发过 / waiting 我发了一条，等对方回 / request 对方先发、我还没回
 * （陌生人消息）/ new 谁都没发过 / blocked 我拉黑了对方 / gone 对方账号已删除
 */
export type ConversationState =
  | "friend"
  | "open"
  | "waiting"
  | "request"
  | "new"
  | "blocked"
  | "gone";

export type ChatReaction = { userId: string; emoji: string };

/** 聊天里的一张图；过期了没有地址。宽高是原图的（还没发出去的图不知道时为 0） */
export type ChatImage = {
  url: string;
  width: number;
  height: number;
  expired: boolean;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  /** card：分享的卡片，content 是附言；sticker：OJ 表情，content 是表情的 key；image：图片，看 image */
  type: "text" | "system" | "card" | "sticker" | "image";
  content: string;
  card: ChatCard | null;
  image: ChatImage | null;
  recalled: boolean;
  /** 管理员因举报删掉的（recalled 也是 true） */
  removed: boolean;
  /** 表情回应，先回应的在前 */
  reactions: ChatReaction[];
  clientId: string;
  createTime: string;
  /** 只在页面上：还没发出去 / 发送失败 */
  status?: "sending" | "failed";
};

export type Conversation = {
  id: string;
  peer: ChatUser | null;
  remark: string;
  state: ConversationState;
  pinned: boolean;
  muted: boolean;
  /** 标为完成了（之后没有新消息）：收在「已完成」里 */
  done: boolean;
  unread: number;
  lastReadId: string;
  lastMessage: ChatMessage | null;
  lastMessageTime: string;
  /** 对方发给我的、待处理的好友申请 */
  requestId: string;
  /** 我已经申请加对方 */
  requestSent: boolean;
};

export type ChatUnread = {
  messages: number;
  quiet: boolean;
  strangers: number;
  friendRequests: number;
  /** 没读的通知 */
  notifications: number;
  /** 我被禁止私信到什么时候；没禁为空 */
  mutedUntil: string;
  /** 我被多人举报、还没处理完：不能给陌生人发消息 */
  paused: boolean;
};

const STATES: ConversationState[] = [
  "friend",
  "open",
  "waiting",
  "request",
  "new",
  "blocked",
  "gone",
];

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

export const normalizeChatUser = (raw?: ChatUserVO | null): ChatUser | null =>
  raw?.id === undefined || raw?.id === null
    ? null
    : {
        id: text(raw.id),
        userName: text(raw.userName) || "未设置昵称",
        userAvatar: text(raw.userAvatar),
        userProfile: text(raw.userProfile),
        userRole: text(raw.userRole),
      };

const MESSAGE_TYPES: ChatMessage["type"][] = [
  "system",
  "card",
  "sticker",
  "image",
];

const messageType = (raw: ChatMessageVO): ChatMessage["type"] =>
  MESSAGE_TYPES.find((type) => type === raw.type) ?? "text";

export const normalizeReactions = (
  raw?: ChatReactionVO[] | null
): ChatReaction[] =>
  (raw ?? [])
    .filter((item) => item?.userId !== undefined && item?.emoji)
    .map((item) => ({ userId: text(item.userId), emoji: text(item.emoji) }));

export const normalizeChatImage = (
  raw?: ChatImageVO | null
): ChatImage | null =>
  raw
    ? {
        url: raw.expired ? "" : text(raw.url),
        width: Math.max(0, Number(raw.width) || 0),
        height: Math.max(0, Number(raw.height) || 0),
        expired: Boolean(raw.expired),
      }
    : null;

/** 聊天里的图片在页面上多大：等比缩进 maxSide 见方，不放大；太细长的最窄 minSide */
export const chatImageBox = (
  width: number,
  height: number,
  maxSide = 260,
  minSide = 48
) => {
  if (width <= 0 || height <= 0) return null;
  const scale = Math.min(1, maxSide / width, maxSide / height);
  return {
    width: Math.max(minSide, Math.round(width * scale)),
    height: Math.max(minSide, Math.round(height * scale)),
  };
};

export const normalizeMessage = (raw: ChatMessageVO): ChatMessage => ({
  id: text(raw.id),
  conversationId: text(raw.conversationId),
  senderId: text(raw.senderId),
  type: messageType(raw),
  content: text(raw.content),
  card:
    raw.type === "card" && !raw.recalled
      ? normalizeChatCard(raw.card, raw.cardType)
      : null,
  image:
    raw.type === "image" && !raw.recalled
      ? normalizeChatImage(raw.image)
      : null,
  recalled: Boolean(raw.recalled),
  removed: Boolean(raw.removed),
  reactions: raw.recalled ? [] : normalizeReactions(raw.reactions),
  clientId: text(raw.clientId),
  createTime: text(raw.createTime),
});

export const normalizeConversation = (raw: ConversationVO): Conversation => {
  const state = STATES.includes(raw.state as ConversationState)
    ? (raw.state as ConversationState)
    : "new";
  return {
    id: text(raw.id),
    peer: normalizeChatUser(raw.peer),
    remark: text(raw.remark),
    state,
    pinned: Boolean(raw.pinned),
    muted: Boolean(raw.muted),
    done: Boolean(raw.done),
    unread: Math.max(0, Number(raw.unread) || 0),
    lastReadId: text(raw.lastReadId) || "0",
    lastMessage: raw.lastMessage ? normalizeMessage(raw.lastMessage) : null,
    lastMessageTime: text(raw.lastMessageTime),
    requestId: text(raw.requestId),
    requestSent: Boolean(raw.requestSent),
  };
};

export const normalizeUnread = (raw?: ChatUnreadVO | null): ChatUnread => ({
  messages: Math.max(0, Number(raw?.messages) || 0),
  quiet: Boolean(raw?.quiet),
  strangers: Math.max(0, Number(raw?.strangers) || 0),
  friendRequests: Math.max(0, Number(raw?.friendRequests) || 0),
  notifications: Math.max(0, Number(raw?.notifications) || 0),
  mutedUntil: text(raw?.mutedUntil),
  paused: Boolean(raw?.paused),
});

// ===== id：雪花 id 是字符串，先比长度再比字典序 =====

export const compareIds = (a: string, b: string) =>
  a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0;

export const isAfter = (id: string, other: string) => compareIds(id, other) > 0;

export const newClientId = () =>
  `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// ===== 显示 =====

export const conversationName = (conversation: Conversation) =>
  conversation.remark || conversation.peer?.userName || "已注销用户";

/** 侧栏红点：数字是未读消息、好友申请和没读的通知；没数字但有免打扰、陌生人的未读时只亮小圆点 */
export const unreadBadge = (unread: ChatUnread) => {
  const count = unread.messages + unread.friendRequests + unread.notifications;
  return { count, dot: count === 0 && unread.quiet };
};

export const badgeText = (count: number) =>
  count > 99 ? "99+" : String(count);

/** 列表里的一行摘要：代码块换成 [代码]，只取一行 */
export const messagePreview = (
  message: ChatMessage | null,
  myId: string
): string => {
  if (!message) return "";
  if (message.removed) return "一条消息因违规被删除";
  if (message.recalled) {
    return message.senderId === myId
      ? "你撤回了一条消息"
      : "对方撤回了一条消息";
  }
  if (message.type === "card")
    return cardPreview(message.card, message.content);
  if (message.type === "sticker") return stickerPreview(message.content);
  if (message.type === "image") return "[图片]";
  return message.content
    .replace(/```[\s\S]*?(```|$)/g, " [代码] ")
    .replace(/\s+/g, " ")
    .trim();
};

/** 按最后一条消息的时间，新的在前 */
const byTime = (a: Conversation, b: Conversation) => {
  const ta = Date.parse(a.lastMessageTime) || 0;
  const tb = Date.parse(b.lastMessageTime) || 0;
  return tb - ta || compareIds(b.id, a.id);
};

/**
 * 消息页左边的三堆：消息列表、陌生人消息（对方先发、我还没回）、已完成。
 * 完成的不管是不是陌生人都只在「已完成」里；来了新消息后端就不再算完成
 */
export const splitConversations = (list: Conversation[]) => ({
  main: list.filter((item) => !item.done && item.state !== "request"),
  strangers: list.filter((item) => !item.done && item.state === "request"),
  // 已完成里不管置顶，只按时间
  done: list.filter((item) => item.done).sort(byTime),
});

/** 置顶的在前，其余按最后一条消息的时间，新的在前 */
export const sortConversations = (list: Conversation[]) =>
  [...list].sort((a, b) =>
    a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : byTime(a, b)
  );

const formatUntil = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

/** 输入框为什么不能用（能发时为空）；restriction 是我因为被举报受的限制 */
export const composerLock = (
  conversation: Conversation,
  restriction: Pick<ChatUnread, "mutedUntil" | "paused"> = {
    mutedUntil: "",
    paused: false,
  }
): string => {
  if (restriction.mutedUntil && Date.parse(restriction.mutedUntil) > Date.now())
    return `你被禁止私信到 ${formatUntil(restriction.mutedUntil)}`;
  if (
    restriction.paused &&
    !["friend", "blocked", "gone"].includes(conversation.state)
  )
    return "你被多人举报，暂时不能给陌生人发消息";
  switch (conversation.state) {
    case "waiting":
      return "对方回复前只能发一条";
    case "blocked":
      return "已拉黑对方";
    case "gone":
      return "对方的账号已注销";
    default:
      return "";
  }
};

/** 会话列表、聊天顶部的时间：今天 14:20 / 昨天 / 12月3日 / 2025年12月3日 */
export const formatListTime = (value: string, now = new Date()) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  const day = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((day(now) - day(date)) / 86_400_000);
  if (diffDays === 0)
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (diffDays === 1) return "昨天";
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
};

/** 聊天窗口里的时间分隔：今天只写时刻，其余带日期 */
export const formatDividerTime = (value: string, now = new Date()) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  const day = formatListTime(value, now);
  return day.includes(":") ? clock : `${day} ${clock}`;
};

// ===== 聊天窗口的时间线 =====

/** 两条消息隔多久以上插一条时间 */
export const TIME_GAP_MS = 5 * 60_000;

export type TimelineRow =
  | { kind: "time"; key: string; label: string }
  | { kind: "unread"; key: string }
  | {
      kind: "message";
      key: string;
      message: ChatMessage;
      mine: boolean;
      /** 和上一条是同一个人连着发的：不再显示头像 */
      grouped: boolean;
    };

/**
 * 消息 → 时间分隔、「以下是新消息」分隔线（unreadFrom 是打开会话时第一条未读的 id）、连发合并
 */
export const buildTimeline = (
  messages: ChatMessage[],
  myId: string,
  unreadFrom: string,
  now = new Date()
): TimelineRow[] => {
  const rows: TimelineRow[] = [];
  let previous: ChatMessage | null = null;
  let unreadPlaced = false;
  for (const message of messages) {
    const at = Date.parse(message.createTime) || 0;
    const before = previous ? Date.parse(previous.createTime) || 0 : 0;
    const newTime = !previous || at - before >= TIME_GAP_MS;
    if (newTime) {
      rows.push({
        kind: "time",
        key: `time-${message.id || message.clientId}`,
        label: formatDividerTime(message.createTime, now),
      });
    }
    let breakGroup = newTime;
    if (
      !unreadPlaced &&
      unreadFrom &&
      message.id &&
      compareIds(message.id, unreadFrom) >= 0
    ) {
      rows.push({ kind: "unread", key: "unread" });
      unreadPlaced = true;
      breakGroup = true;
    }
    const mine = message.senderId === myId;
    rows.push({
      kind: "message",
      key: message.clientId || message.id,
      message,
      mine,
      grouped:
        !breakGroup &&
        previous !== null &&
        previous.type !== "system" &&
        message.type !== "system" &&
        !previous.recalled &&
        previous.senderId === message.senderId,
    });
    previous = message;
  }
  return rows;
};

/** 打开会话时第一条未读的 id（对方发的、在已读位置之后）；没有就是空 */
export const firstUnreadId = (
  messages: ChatMessage[],
  lastReadId: string,
  myId: string
) =>
  messages.find(
    (message) =>
      message.id &&
      message.senderId !== myId &&
      message.type !== "system" &&
      isAfter(message.id, lastReadId || "0")
  )?.id ?? "";

/**
 * 合并消息：按 id 去重（推送和接口可能都带来同一条），页面上还没发出去的（没有 id）用 clientId 对上；
 * 有 id 的按 id 排，没发出去的跟在后面
 */
export const mergeMessages = (
  existing: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] => {
  const byKey = new Map<string, ChatMessage>();
  const keyOf = (message: ChatMessage) =>
    message.clientId ? `c:${message.clientId}` : `i:${message.id}`;
  for (const message of [...existing, ...incoming]) {
    const key = keyOf(message);
    const old = byKey.get(key);
    // 已经发出去的（有 id）比页面上的临时消息新；临时消息不覆盖发出去的
    if (message.id) byKey.set(key, { ...message, status: undefined });
    else if (!old || !old.id) byKey.set(key, { ...old, ...message });
  }
  const seenIds = new Set<string>();
  const result: ChatMessage[] = [];
  for (const message of byKey.values()) {
    if (message.id) {
      if (seenIds.has(message.id)) continue;
      seenIds.add(message.id);
    }
    result.push(message);
  }
  return result.sort((a, b) => {
    if (a.id && b.id) return compareIds(a.id, b.id);
    if (a.id) return -1;
    if (b.id) return 1;
    return (Date.parse(a.createTime) || 0) - (Date.parse(b.createTime) || 0);
  });
};

// ===== 表情回应 =====

/** 好友和已经聊起来的陌生人才能回应 */
export const canReact = (conversation: Conversation) =>
  conversation.state === "friend" || conversation.state === "open";

export type ReactionGroup = {
  emoji: string;
  count: number;
  /** 里面有我的 */
  mine: boolean;
  userIds: string[];
};

/** 同一个表情并成一个，按第一次出现的顺序 */
export const groupReactions = (
  reactions: ChatReaction[],
  myId: string
): ReactionGroup[] => {
  const groups = new Map<string, ReactionGroup>();
  for (const reaction of reactions) {
    const group = groups.get(reaction.emoji) ?? {
      emoji: reaction.emoji,
      count: 0,
      mine: false,
      userIds: [],
    };
    group.count += 1;
    group.mine ||= reaction.userId === myId;
    group.userIds.push(reaction.userId);
    groups.set(reaction.emoji, group);
  }
  return [...groups.values()];
};

/** 我点了一个表情之后的回应：点自己已经选的是取消，否则换成它（每人只留一个） */
export const toggleReaction = (
  reactions: ChatReaction[],
  myId: string,
  emoji: string
): { reactions: ChatReaction[]; emoji: string | null } => {
  const mine = reactions.find((reaction) => reaction.userId === myId);
  const others = reactions.filter((reaction) => reaction.userId !== myId);
  if (mine?.emoji === emoji) return { reactions: others, emoji: null };
  return { reactions: [...others, { userId: myId, emoji }], emoji };
};

export const RECALL_WINDOW_MS = 2 * 60_000;

export const canRecall = (
  message: ChatMessage,
  myId: string,
  now = Date.now()
) =>
  Boolean(message.id) &&
  !message.status &&
  !message.recalled &&
  message.type !== "system" &&
  message.senderId === myId &&
  now - (Date.parse(message.createTime) || 0) < RECALL_WINDOW_MS;

// ===== 消息正文：代码块和链接 =====

export type MessagePart =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string }
  | { kind: "code"; code: string; language: string };

const URL_PATTERN = /https?:\/\/[^\s<>"'，。！？、）)]+/g;

const linkify = (value: string): MessagePart[] => {
  const parts: MessagePart[] = [];
  let last = 0;
  for (const match of value.matchAll(URL_PATTERN)) {
    const index = match.index ?? 0;
    if (index > last)
      parts.push({ kind: "text", text: value.slice(last, index) });
    parts.push({ kind: "link", text: match[0] });
    last = index + match[0].length;
  }
  if (last < value.length)
    parts.push({ kind: "text", text: value.slice(last) });
  return parts;
};

/** 按 ``` 分出代码块（没写结尾的 ``` 也算到末尾），其余文字里认出链接 */
export const parseMessageText = (content: string): MessagePart[] => {
  const parts: MessagePart[] = [];
  const fence = /```([\w#+.-]*)[^\n]*\n?([\s\S]*?)(?:```|$)/g;
  let last = 0;
  for (const match of content.matchAll(fence)) {
    const index = match.index ?? 0;
    const before = content.slice(last, index).replace(/\n$/, "");
    if (before) parts.push(...linkify(before));
    parts.push({
      kind: "code",
      language: match[1].toLowerCase(),
      code: match[2].replace(/\n$/, ""),
    });
    last = index + match[0].length;
  }
  const rest = content.slice(last).replace(/^\n/, "");
  if (rest) parts.push(...linkify(rest));
  return parts;
};

// ===== 草稿（localStorage，按人和会话） =====

const draftKey = (userId: string, conversationId: string) =>
  `myoj:chat-draft:${userId}:${conversationId}`;

export const loadDraft = (userId: string, conversationId: string) => {
  try {
    return localStorage.getItem(draftKey(userId, conversationId)) ?? "";
  } catch {
    return "";
  }
};

export const saveDraft = (
  userId: string,
  conversationId: string,
  value: string
) => {
  try {
    if (value.trim()) {
      localStorage.setItem(draftKey(userId, conversationId), value);
    } else {
      localStorage.removeItem(draftKey(userId, conversationId));
    }
  } catch {
    // 存不了草稿不影响聊天
  }
};

// ===== 接口 =====

type Response<T> = { code?: number; data?: T; message?: string };

/** 接口报错：message 可以直接显示 */
export class ChatError extends Error {
  constructor(message: string, readonly code?: number) {
    super(message);
  }
}

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) {
    throw new ChatError(response.message || fallback, response.code);
  }
  return response.data as T;
};

const id = (value: ApiId) => toGeneratedApiId(value);

export const fetchConversations = async () =>
  (
    unwrap(
      await ChatControllerService.listChatConversations(),
      "会话加载失败"
    ) ?? []
  ).map(normalizeConversation);

export const fetchConversation = async (conversationId: ApiId) =>
  normalizeConversation(
    unwrap(
      await ChatControllerService.getChatConversation(id(conversationId)),
      "会话加载失败"
    )
  );

export const openConversationWith = async (userId: ApiId) =>
  normalizeConversation(
    unwrap(
      await ChatControllerService.openChatConversation({
        userId: id(userId),
      }),
      "打不开会话"
    )
  );

export const updateConversationSetting = async (
  conversationId: ApiId,
  setting: { pinned?: boolean; muted?: boolean; done?: boolean }
) =>
  unwrap(
    await ChatControllerService.updateChatConversation({
      conversationId: id(conversationId),
      ...setting,
    }),
    "设置失败"
  );

export const removeConversation = async (conversationId: ApiId) =>
  unwrap(
    await ChatControllerService.deleteChatConversation({
      id: id(conversationId),
    }),
    "删除失败"
  );

export const fetchMessages = async (
  conversationId: ApiId,
  options: { beforeId?: string; afterId?: string; limit?: number } = {}
) =>
  (
    unwrap(
      await ChatControllerService.listChatMessages(
        id(conversationId),
        options.beforeId ? id(options.beforeId) : undefined,
        options.afterId ? id(options.afterId) : undefined,
        options.limit
      ),
      "消息加载失败"
    ) ?? []
  ).map(normalizeMessage);

/** 发一条：文字（content）、OJ 表情（sticker）或图片（image：用 purpose=chat 传好的地址），只给一种 */
export const postMessage = async (
  conversationId: ApiId,
  clientId: string,
  body: { content?: string; sticker?: string; image?: string }
) =>
  normalizeMessage(
    unwrap(
      await ChatControllerService.sendChatMessage({
        conversationId: id(conversationId),
        content: body.sticker || body.image ? undefined : body.content,
        sticker: body.sticker,
        image: body.image,
        clientId,
      }),
      "发送失败"
    )
  );

/** 回应一条消息，emoji 为空是取消；返回这条消息现在全部的回应 */
export const reactToMessage = async (messageId: ApiId, emoji: string | null) =>
  normalizeReactions(
    unwrap(
      await ChatControllerService.reactChatMessage({
        messageId: id(messageId),
        emoji: emoji ?? undefined,
      }),
      "回应失败"
    )
  );

export const recallChatMessage = async (messageId: ApiId) =>
  unwrap(
    await ChatControllerService.recallChatMessage({ messageId: id(messageId) }),
    "撤回失败"
  );

export const markConversationRead = async (
  conversationId: ApiId,
  messageId: ApiId
) =>
  unwrap(
    await ChatControllerService.markChatRead({
      conversationId: id(conversationId),
      messageId: id(messageId),
    }),
    "标记已读失败"
  );

export const fetchUnread = async () =>
  normalizeUnread(
    unwrap(await ChatControllerService.getChatUnread(), "未读加载失败")
  );
