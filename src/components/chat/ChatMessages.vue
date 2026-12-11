<template>
  <div class="chat-messages">
    <div ref="scroller" class="scroller" @scroll.passive="onScroll">
      <p v-if="thread.loading && thread.items.length" class="loading-older">
        加载中…
      </p>
      <p v-if="thread.error && !thread.items.length" class="hint">
        {{ thread.error }}
        <button class="link" type="button" @click="reload">重试</button>
      </p>
      <p
        v-else-if="thread.loaded && !thread.items.length"
        class="hint empty-hint"
      >
        还没有消息
      </p>

      <template v-for="row in rows" :key="row.key">
        <div v-if="row.kind === 'time'" class="time-row">{{ row.label }}</div>
        <div
          v-else-if="row.kind === 'unread'"
          ref="unreadRow"
          class="unread-row"
        >
          <span>以下是新消息</span>
        </div>
        <div
          v-else-if="row.message.type === 'system'"
          class="system-row"
          :data-id="row.message.id"
        >
          {{ row.message.content }}
        </div>
        <div v-else-if="row.message.removed" class="system-row">
          一条消息因违规被删除
        </div>
        <div v-else-if="row.message.recalled" class="system-row">
          {{ row.mine ? "你撤回了一条消息" : "对方撤回了一条消息" }}
          <button
            v-if="row.mine && recalledTexts.has(row.message.id)"
            class="link"
            type="button"
            @click="emit('reedit', recalledTexts.get(row.message.id) ?? '')"
          >
            重新编辑
          </button>
        </div>
        <div
          v-else
          :class="['message-row', { mine: row.mine, grouped: row.grouped }]"
        >
          <span v-if="row.grouped" class="avatar-space" />
          <UserCardPopover
            v-else-if="!row.mine && conversation.peer"
            class="avatar"
            :user-id="conversation.peer.id"
          >
            <UserAvatar
              :avatar="conversation.peer.userAvatar"
              :name="conversation.peer.userName"
              :size="34"
            />
          </UserCardPopover>
          <UserAvatar
            v-else
            class="avatar"
            :avatar="row.mine ? myAvatar : conversation.peer?.userAvatar"
            :name="row.mine ? myName : conversation.peer?.userName"
            :size="34"
          />
          <div class="message-body">
            <div class="bubble-line">
              <div
                v-if="row.message.type === 'sticker'"
                class="sticker-message"
              >
                <StickerImage :name="row.message.content" />
              </div>
              <ChatImage
                v-else-if="row.message.image"
                :image="row.message.image"
                :preview="localPreviewOf(row.message.clientId)"
              />
              <div
                v-else-if="row.message.type === 'text' && jumboOf(row.message)"
                :class="['jumbo', `n${jumboOf(row.message)}`]"
              >
                {{ row.message.content }}
              </div>
              <div v-else-if="row.message.card" class="card-stack">
                <ChatCard
                  :card="row.message.card"
                  :from-me="row.mine"
                  :sender-name="peerName"
                  @open="(card) => emit('open-card', card)"
                />
                <div v-if="row.message.content" class="bubble">
                  <MessageContent :content="row.message.content" />
                </div>
              </div>
              <div v-else class="bubble">
                <MessageContent :content="row.message.content" />
              </div>
              <span
                v-if="row.message.status === 'sending'"
                class="state sending"
                aria-label="发送中"
              >
                <AppIcon name="spinner" :size="14" />
              </span>
              <button
                v-else-if="row.message.status === 'failed'"
                class="state failed tip-up"
                type="button"
                data-tip="没发出去，点一下重发"
                aria-label="重发"
                @click="retry(conversation.id, row.message.clientId)"
              >
                !
              </button>
              <button
                v-if="row.message.status === 'failed'"
                class="link quiet"
                type="button"
                @click="discard(conversation.id, row.message.clientId)"
              >
                删除
              </button>
              <button
                v-else-if="canRecall(row.message, me, now)"
                class="link quiet recall"
                type="button"
                @click="recall(conversation.id, row.message)"
              >
                撤回
              </button>
              <span v-if="row.message.id" class="actions">
                <button
                  v-if="reactable"
                  class="action"
                  type="button"
                  data-tip="回应"
                  aria-label="回应"
                  @click="openPopover('react', row.message, $event)"
                >
                  <AppIcon name="smile" :size="16" />
                </button>
                <button
                  v-if="hasMore(row.message, row.mine)"
                  class="action"
                  type="button"
                  data-tip="更多"
                  aria-label="更多"
                  @click="openPopover('more', row.message, $event)"
                >
                  <AppIcon name="more" :size="16" />
                </button>
              </span>
            </div>
            <!-- 一直在（空的时候藏起来），第一个回应出现时也有弹出的动画 -->
            <TransitionGroup
              tag="div"
              name="pop"
              :class="['reactions', { empty: !row.message.reactions.length }]"
            >
              <button
                v-for="group in groupReactions(row.message.reactions, me)"
                :key="group.emoji"
                :class="['reaction', { mine: group.mine }]"
                type="button"
                :title="whoReacted(group.userIds)"
                :aria-label="`${group.emoji} ${whoReacted(group.userIds)}`"
                :aria-pressed="group.mine"
                :disabled="!reactable"
                @click="react(conversation.id, row.message, group.emoji)"
              >
                <span class="reaction-emoji">{{ group.emoji }}</span>
                <span v-if="group.count > 1" class="num">{{
                  group.count
                }}</span>
              </button>
            </TransitionGroup>
          </div>
        </div>
      </template>
    </div>

    <ChatEffects ref="effects" />

    <FloatingPanel
      ref="floating"
      :anchor="popover?.anchor ?? null"
      :align="popover?.mine ? 'end' : 'start'"
      @close="popover = null"
    >
      <div v-if="popover?.kind === 'react'" class="quick-reactions">
        <button
          v-for="emoji in QUICK_REACTIONS"
          :key="emoji"
          :class="['quick', { on: myReaction(popover.message) === emoji }]"
          type="button"
          :aria-label="emoji"
          @click="reactWith(emoji)"
        >
          {{ emoji }}
        </button>
        <button
          class="quick more"
          type="button"
          aria-label="更多表情"
          @click="showFullPicker"
        >
          <AppIcon name="plus" :size="16" />
        </button>
      </div>
      <EmojiPicker
        v-else-if="popover?.kind === 'picker'"
        :user-id="me"
        @pick="reactWith"
        @close="popover = null"
      />
      <div v-else-if="popover?.kind === 'more'" class="more-menu" role="menu">
        <button
          v-if="copyable(popover.message)"
          class="menu-item"
          type="button"
          role="menuitem"
          @click="copy(popover.message)"
        >
          <AppIcon name="copy" :size="15" />
          复制
        </button>
        <button
          v-if="!popover.mine"
          class="menu-item danger"
          type="button"
          role="menuitem"
          @click="report(popover.message)"
        >
          <AppIcon name="flag" :size="15" />
          举报
        </button>
      </div>
    </FloatingPanel>

    <Transition name="fade">
      <button
        v-if="newBelow > 0"
        class="btn sm new-below"
        type="button"
        @click="scrollToBottom(true)"
      >
        {{ newBelow }} 条新消息
        <AppIcon name="arrow-down" :size="14" />
      </button>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineProps,
  nextTick,
  onBeforeUnmount,
  onMounted,
  PropType,
  ref,
  watch,
} from "vue";

import message from "@arco-design/web-vue/es/message";

import ChatCard from "@/components/chat/cards/ChatCard.vue";
import ChatEffects from "@/components/chat/ChatEffects.vue";
import ChatImage from "@/components/chat/ChatImage.vue";
import EmojiPicker from "@/components/chat/EmojiPicker.vue";
import MessageContent from "@/components/chat/MessageContent.vue";
import StickerImage from "@/components/chat/StickerImage.vue";
import UserCardPopover from "@/components/chat/UserCardPopover.vue";
import FloatingPanel from "@/components/common/FloatingPanel.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { openReport } from "@/composables/useReport";
import {
  buildTimeline,
  canReact,
  canRecall,
  ChatMessage,
  Conversation,
  conversationName,
  firstUnreadId,
  groupReactions,
} from "@/services/chat";
import type { ChatCard as Card } from "@/services/chatCards";
import { effectOf, emojiOnlyCount, QUICK_REACTIONS } from "@/services/emoji";
import { copyText } from "@/utils/copyText";

const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
  me: { type: String, required: true },
  myAvatar: { type: String, default: "" },
  myName: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "reedit", text: string): void;
  (event: "open-card", card: Card): void;
}>();

const peerName = computed(() => conversationName(props.conversation));

const chat = useChat();
const { recalledTexts, retry, discard, recall, react, localPreviewOf } = chat;
// 先建好这个会话的消息缓存，computed 里只读
chat.threadOf(props.conversation.id);
const thread = computed(() => chat.threadOf(props.conversation.id));

/** 离底部这么近算「在最下面」：新消息来了自动滚下去 */
const NEAR_BOTTOM = 120;

const scroller = ref<HTMLElement | null>(null);
const unreadRow = ref<HTMLElement[] | HTMLElement | null>(null);
const newBelow = ref(0);
/** 打开会话时第一条未读：「以下是新消息」只在这次打开时画 */
const unreadFrom = ref("");
const now = ref(Date.now());
const clock = window.setInterval(() => (now.value = Date.now()), 15_000);
onBeforeUnmount(() => window.clearInterval(clock));

const rows = computed(() =>
  buildTimeline(thread.value.items, props.me, unreadFrom.value)
);

// ===== 表情：纯表情放大、回应、动画 =====

/** 只有 1 到 3 个表情的文字消息放大显示（返回个数，0 是普通消息） */
const jumboOf = (item: ChatMessage) =>
  item.content.includes("```") ? 0 : emojiOnlyCount(item.content);

const reactable = computed(() => canReact(props.conversation));

const whoReacted = (userIds: string[]) =>
  userIds.map((id) => (id === props.me ? "你" : peerName.value)).join("、");

const myReaction = (item: ChatMessage) =>
  item.reactions.find((reaction) => reaction.userId === props.me)?.emoji ?? "";

type Popover = {
  kind: "react" | "picker" | "more";
  message: ChatMessage;
  mine: boolean;
  anchor: HTMLElement;
};

const popover = ref<Popover | null>(null);
const floating = ref<InstanceType<typeof FloatingPanel> | null>(null);

const openPopover = (
  kind: Popover["kind"],
  item: ChatMessage,
  event: MouseEvent
) => {
  const anchor = event.currentTarget as HTMLElement;
  if (popover.value?.anchor === anchor && popover.value.kind === kind) {
    popover.value = null;
    return;
  }
  popover.value = {
    kind,
    message: item,
    mine: item.senderId === props.me,
    anchor,
  };
};

const showFullPicker = async () => {
  if (!popover.value) return;
  popover.value = { ...popover.value, kind: "picker" };
  await nextTick();
  floating.value?.place();
};

const reactWith = (emoji: string) => {
  const target = popover.value?.message;
  popover.value = null;
  if (!target) return;
  // 用最新的那份（推送可能刚改过回应）
  const latest = thread.value.items.find((item) => item.id === target.id);
  void react(props.conversation.id, latest ?? target, emoji);
};

/** 「更多」里有东西才显示：文字能复制，别人的消息能举报 */
const copyable = (item: ChatMessage) =>
  item.type === "text" || (item.type === "card" && Boolean(item.content));
const hasMore = (item: ChatMessage, mine: boolean) =>
  copyable(item) || (!mine && Boolean(props.conversation.peer));

const copy = async (item: ChatMessage) => {
  popover.value = null;
  if (await copyText(item.content)) message.success("已复制");
};

const report = (item: ChatMessage) => {
  popover.value = null;
  openReport({ kind: "message", messageId: item.id, name: peerName.value });
};

const effects = ref<InstanceType<typeof ChatEffects> | null>(null);
/** 播过的（发出去前后是两份，用 clientId 认） */
const played = new Set<string>();
/** 刚发的、刚收到的才播，补拉到的旧消息不播 */
const FRESH_MS = 15_000;

const maybePlay = (item: ChatMessage) => {
  if (item.type !== "text" || item.recalled) return;
  const effect = effectOf(item.content);
  const key = item.clientId || item.id;
  if (!effect || played.has(key)) return;
  const age = Date.now() - (Date.parse(item.createTime) || 0);
  if (item.id && age > FRESH_MS) return;
  played.add(key);
  effects.value?.play(effect);
};

const nearBottom = () => {
  const el = scroller.value;
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM;
};

const scrollToBottom = (smooth = false) => {
  newBelow.value = 0;
  void nextTick(() => {
    const el = scroller.value;
    if (el)
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
  });
};

const scrollToUnread = () =>
  nextTick(() => {
    const row = Array.isArray(unreadRow.value)
      ? unreadRow.value[0]
      : unreadRow.value;
    const el = scroller.value;
    if (row && el) el.scrollTop = Math.max(0, row.offsetTop - 60);
    else scrollToBottom();
  });

const reload = async () => {
  await chat.loadLatest(props.conversation.id);
  scrollToBottom();
};

onMounted(async () => {
  // 打开时读到哪：之后标成已读也不影响这次画的分隔线
  const openedReadId = props.conversation.lastReadId;
  if (!thread.value.loaded) await chat.loadLatest(props.conversation.id);
  unreadFrom.value = firstUnreadId(thread.value.items, openedReadId, props.me);
  if (unreadFrom.value) await scrollToUnread();
  else scrollToBottom();
  chat.markRead(props.conversation.id);
});

// 往上翻到头加载更早的，加载完保持在原来看的那条
let loadingOlder = false;
const onScroll = async () => {
  const el = scroller.value;
  if (!el) return;
  if (nearBottom()) newBelow.value = 0;
  if (el.scrollTop > 60 || loadingOlder || !thread.value.hasMore) return;
  loadingOlder = true;
  const before = el.scrollHeight;
  await chat.loadOlder(props.conversation.id);
  await nextTick();
  el.scrollTop += el.scrollHeight - before;
  loadingOlder = false;
};

// 新消息：在最下面（或是自己发的）就跟着滚，否则在底部提示有几条
watch(
  () => {
    const items = thread.value.items;
    const last = items[items.length - 1];
    return last ? `${last.id}|${last.clientId}|${items.length}` : "";
  },
  (current, previous) => {
    if (!previous || !current) return;
    const items = thread.value.items;
    const last = items[items.length - 1];
    if (!last) return;
    const appended =
      current.split("|")[0] !== previous.split("|")[0] || !last.id;
    if (!appended) return;
    maybePlay(last);
    if (last.senderId === props.me || nearBottom()) scrollToBottom(true);
    else newBelow.value += 1;
  }
);
</script>

<style scoped>
.chat-messages {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 22px 16px;
}

.loading-older,
.hint {
  margin: 8px 0;
  color: var(--faint);
  font-size: 12.5px;
  text-align: center;
}

.empty-hint {
  margin-top: 40px;
}

.time-row {
  margin: 14px 0 8px;
  color: var(--faint);
  font-size: 12px;
  text-align: center;
}

.unread-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 0;
  color: var(--danger);
  font-size: 12px;
}

.unread-row::before,
.unread-row::after {
  content: "";
  flex: 1;
  height: 1px;
  background: color-mix(in srgb, var(--danger) 35%, transparent);
}

.system-row {
  margin: 10px auto;
  width: fit-content;
  max-width: 80%;
  padding: 4px 10px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--muted);
  font-size: 12px;
  text-align: center;
}

.message-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 12px;
}

.message-row.grouped {
  margin-top: 4px;
}

.message-row.mine {
  flex-direction: row-reverse;
}

.avatar,
.avatar-space {
  flex: none;
  width: 34px;
}

/* 气泡那一行，下面跟着回应；靠自己这边对齐 */
.message-body {
  min-width: 0;
  max-width: min(600px, 78%);
  display: grid;
  justify-items: start;
  gap: 4px;
}

.message-row.mine .message-body {
  justify-items: end;
}

.bubble-line {
  min-width: 0;
  max-width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
}

.message-row.mine .bubble-line {
  flex-direction: row-reverse;
}

.bubble {
  min-width: 0;
  padding: 8px 12px;
  border-radius: 14px;
  background: var(--fill);
  color: var(--ink);
  font-size: 14px;
  line-height: 1.6;
}

.message-row.mine .bubble {
  background: var(--primary);
  color: var(--on-primary);
}

/* 卡片在上，附言跟在下面，靠自己这边对齐 */
.card-stack {
  min-width: 0;
  display: grid;
  justify-items: start;
  gap: 4px;
}

.message-row.mine .card-stack {
  justify-items: end;
}

.state {
  flex: none;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--faint);
}

.state.sending :deep(svg) {
  animation: spin 1s linear infinite;
}

.state.failed {
  background: var(--danger);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--ink);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.link.quiet {
  flex: none;
  color: var(--faint);
  font-size: 12px;
  text-decoration: none;
}

.link.quiet:hover {
  color: var(--ink);
}

/* 撤回、回应、更多只在悬停这条（或键盘聚焦）时出现 */
.recall,
.actions {
  opacity: 0;
  transition: opacity var(--motion-fast) ease;
}

.message-row:hover .recall,
.recall:focus-visible,
.message-row:hover .actions,
.actions:focus-within {
  opacity: 1;
}

.actions {
  flex: none;
  display: flex;
  gap: 2px;
}

.action {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--faint);
  cursor: pointer;
}

.action:hover {
  background: var(--fill);
  color: var(--ink);
}

/* 只有表情：不加气泡，放大 */
.jumbo {
  line-height: 1.15;
  font-size: 44px;
  white-space: nowrap;
}

.jumbo.n2 {
  font-size: 38px;
}

.jumbo.n3 {
  font-size: 32px;
}

.sticker-message {
  line-height: 0;
}

.reactions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.reactions.empty {
  display: none;
}

.reaction {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--panel);
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background var(--motion-fast) ease,
    border-color var(--motion-fast) ease;
}

.reaction:hover:not(:disabled) {
  background: var(--fill);
}

.reaction:disabled {
  cursor: default;
}

.reaction.mine {
  border-color: color-mix(in srgb, var(--info) 45%, var(--line));
  background: color-mix(in srgb, var(--info) 10%, var(--panel));
  color: var(--info);
}

.reaction-emoji {
  font-size: 15px;
  line-height: 1;
}

.pop-enter-active {
  animation: pop-in 320ms var(--ease-out);
}

.pop-leave-active {
  transition: opacity var(--motion-fast) ease, transform var(--motion-fast) ease;
}

.pop-leave-to {
  opacity: 0;
  transform: scale(0.6);
}

@keyframes pop-in {
  0% {
    opacity: 0;
    transform: scale(0.4);
  }
  60% {
    opacity: 1;
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
  }
}

.quick-reactions {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 5px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

.quick {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  transition: transform var(--motion-fast) var(--ease-out),
    background var(--motion-fast) ease;
}

.quick:hover {
  background: var(--fill);
  transform: scale(1.18);
}

.quick.on {
  background: color-mix(in srgb, var(--info) 14%, var(--panel));
}

.quick.more {
  width: 30px;
  height: 30px;
  background: var(--fill);
}

.more-menu {
  min-width: 120px;
  display: grid;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--body);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.menu-item:hover {
  background: var(--fill);
  color: var(--ink);
}

.menu-item.danger {
  color: var(--danger);
}

.new-below {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  box-shadow: var(--shadow-float);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity var(--motion-fast) ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .state.sending :deep(svg),
  .pop-enter-active {
    animation: none;
  }
}
</style>
