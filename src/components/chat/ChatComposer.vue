<template>
  <div v-if="lock" class="composer locked">
    <span>{{ lock }}</span>
    <button
      v-if="conversation.state === 'waiting' && !conversation.requestSent"
      class="btn sm"
      type="button"
      @click="emit('add-friend')"
    >
      <AppIcon name="user-plus" :size="15" />
      加好友
    </button>
    <button
      v-else-if="conversation.state === 'blocked'"
      class="btn sm"
      type="button"
      @click="emit('unblock')"
    >
      移出黑名单
    </button>
  </div>
  <form v-else class="composer" @submit.prevent="submit">
    <button
      class="icon-btn attach"
      type="button"
      data-tip="发题目、笔记、题单…"
      aria-label="发题目、笔记、题单"
      @click="emit('attach')"
    >
      <AppIcon name="plus" :size="18" />
    </button>
    <textarea
      ref="input"
      v-model="text"
      class="composer-input"
      rows="1"
      :placeholder="placeholder"
      :maxlength="MAX_LENGTH"
      aria-label="消息"
      @keydown="onKeydown"
      @input="resize"
    ></textarea>
    <span v-if="text.length > MAX_LENGTH - 200" class="counter num">
      {{ text.length }}/{{ MAX_LENGTH }}
    </span>
    <button
      class="icon-btn send"
      type="submit"
      :disabled="!text.trim()"
      data-tip="发送（Enter）"
      aria-label="发送"
    >
      <AppIcon name="send" :size="18" />
    </button>
  </form>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineExpose,
  defineProps,
  nextTick,
  onMounted,
  PropType,
  ref,
  watch,
} from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { useChat } from "@/composables/useChat";
import { composerLock, Conversation } from "@/services/chat";

const MAX_LENGTH = 2000;

const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
});

const emit = defineEmits<{
  (event: "send", text: string): void;
  (event: "add-friend"): void;
  (event: "unblock"): void;
  (event: "attach"): void;
}>();

const chat = useChat();
const input = ref<HTMLTextAreaElement | null>(null);
const text = ref(chat.draftOf(props.conversation.id));

const lock = computed(() => composerLock(props.conversation));

const placeholder = computed(() => {
  switch (props.conversation.state) {
    case "new":
      return "加好友前只能发一条";
    case "request":
      return "回复后可以接着聊";
    default:
      return "发消息";
  }
});

let draftTimer: number | undefined;
watch(text, (value) => {
  window.clearTimeout(draftTimer);
  draftTimer = window.setTimeout(
    () => chat.setDraft(props.conversation.id, value),
    300
  );
});

/** 跟着内容长高，最多 8 行左右 */
const resize = () => {
  const el = input.value;
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
};

const submit = () => {
  const value = text.value;
  if (!value.trim()) return;
  emit("send", value);
  text.value = "";
  window.clearTimeout(draftTimer);
  chat.setDraft(props.conversation.id, "");
  void nextTick(resize);
};

/** Enter 发送，Shift+Enter 换行；输入法选字时的 Enter 不算 */
const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
  if (event.keyCode === 229) return;
  event.preventDefault();
  submit();
};

/** 撤回后「重新编辑」：把原文放回输入框 */
const fill = (value: string) => {
  text.value = value;
  void nextTick(() => {
    resize();
    input.value?.focus();
  });
};

const focus = () => input.value?.focus();

onMounted(() => {
  resize();
  focus();
});

defineExpose({ fill, focus });
</script>

<style scoped>
.composer {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  margin: 0 18px 18px;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--panel);
  transition: border-color var(--motion-fast) ease,
    box-shadow var(--motion-fast) ease;
}

.composer:focus-within {
  border-color: var(--line-strong);
  box-shadow: var(--focus-ring);
}

.composer-input {
  flex: 1;
  min-width: 0;
  min-height: 36px;
  max-height: 200px;
  padding: 7px 0;
  border: none;
  outline: none;
  resize: none;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
  line-height: 22px;
}

/* 外框已经有焦点环，里面的输入框不再画一圈 */
.composer-input:focus-visible {
  box-shadow: none;
}

.counter {
  align-self: center;
  color: var(--faint);
  font-size: 12px;
}

.send,
.attach {
  flex: none;
}

.attach {
  color: var(--muted);
}

.composer.locked {
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 54px;
  padding: 8px 14px;
  border-style: dashed;
  color: var(--muted);
  font-size: 13px;
}
</style>
