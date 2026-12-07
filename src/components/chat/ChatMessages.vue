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
          <UserAvatar
            v-if="!row.grouped"
            class="avatar"
            :avatar="row.mine ? myAvatar : conversation.peer?.userAvatar"
            :name="row.mine ? myName : conversation.peer?.userName"
            :size="34"
          />
          <span v-else class="avatar-space" />
          <div class="bubble-line">
            <div v-if="row.message.card" class="card-stack">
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
          </div>
        </div>
      </template>
    </div>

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

import ChatCard from "@/components/chat/cards/ChatCard.vue";
import MessageContent from "@/components/chat/MessageContent.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import {
  buildTimeline,
  canRecall,
  Conversation,
  conversationName,
  firstUnreadId,
} from "@/services/chat";
import type { ChatCard as Card } from "@/services/chatCards";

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
const { recalledTexts, retry, discard, recall } = chat;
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

.bubble-line {
  min-width: 0;
  max-width: min(600px, 78%);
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

/* 撤回只在悬停这条（或键盘聚焦）时出现 */
.recall {
  opacity: 0;
  transition: opacity var(--motion-fast) ease;
}

.message-row:hover .recall,
.recall:focus-visible {
  opacity: 1;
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
  .state.sending :deep(svg) {
    animation: none;
  }
}
</style>
