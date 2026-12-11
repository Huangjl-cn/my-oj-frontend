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
  <form v-else ref="form" class="composer" @submit.prevent="submit">
    <ul v-if="attachments.length" class="attachments" aria-label="要发的图片">
      <li v-for="item in attachments" :key="item.key" class="attachment">
        <img :src="item.preview" alt="" />
        <button
          class="remove"
          type="button"
          aria-label="去掉这张图"
          @click="removeAttachment(item.key)"
        >
          <AppIcon name="close" :size="12" />
        </button>
      </li>
    </ul>
    <Transition name="picker">
      <EmojiPicker
        v-if="pickerOpen"
        class="emoji-panel"
        :user-id="chat.me.value"
        stickers
        :sticker-refusal="stickerRefusal"
        @pick="insert"
        @sticker="sendSticker"
        @close="closePicker"
      />
    </Transition>
    <button
      :class="['icon-btn', 'attach', { on: pickerOpen }]"
      type="button"
      data-tip="表情"
      aria-label="表情"
      :aria-expanded="pickerOpen"
      @click="pickerOpen = !pickerOpen"
    >
      <AppIcon name="smile" :size="18" />
    </button>
    <button
      class="icon-btn attach"
      type="button"
      data-tip="图片"
      aria-label="发图片"
      @click="pickImages"
    >
      <AppIcon name="image" :size="18" />
    </button>
    <input
      ref="fileInput"
      class="file-input"
      type="file"
      :accept="IMAGE_TYPES.join(',')"
      multiple
      tabindex="-1"
      aria-hidden="true"
      @change="onFilesChosen"
    />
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
      @pointerdown="pickerOpen = false"
      @keydown="onKeydown"
      @paste="onPaste"
      @input="resize"
    ></textarea>
    <span v-if="text.length > MAX_LENGTH - 200" class="counter num">
      {{ text.length }}/{{ MAX_LENGTH }}
    </span>
    <button
      class="icon-btn send"
      type="submit"
      :disabled="!text.trim() && !attachments.length"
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
  onBeforeUnmount,
  onMounted,
  PropType,
  ref,
  watch,
} from "vue";

import EmojiPicker from "@/components/chat/EmojiPicker.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { useChat } from "@/composables/useChat";
import { useDismissable } from "@/composables/useDismissable";
import message from "@arco-design/web-vue/es/message";

import { composerLock, Conversation } from "@/services/chat";
import { cardRefusal } from "@/services/chatCards";

const MAX_LENGTH = 2000;

const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
});

const emit = defineEmits<{
  (event: "send", text: string): void;
  (event: "add-friend"): void;
  (event: "unblock"): void;
  (event: "attach"): void;
  (event: "sticker", key: string): void;
  (event: "image", file: File): void;
}>();

const chat = useChat();
const input = ref<HTMLTextAreaElement | null>(null);
const text = ref(chat.draftOf(props.conversation.id));

const lock = computed(() =>
  composerLock(props.conversation, chat.restriction.value)
);

// ===== 表情面板：点了插到光标处，面板不关；OJ 表情直接发。点输入栏外面或输入框就收起 =====

const form = ref<HTMLFormElement | null>(null);
const pickerOpen = ref(false);
useDismissable(form, pickerOpen);

const closePicker = () => {
  pickerOpen.value = false;
  input.value?.focus();
};

/** OJ 表情和公开卡片一个规则：要聊起来，或者是回复 */
const stickerRefusal = computed(() =>
  cardRefusal("question", props.conversation.state)
);

const insert = (emoji: string) => {
  const el = input.value;
  const start = el?.selectionStart ?? text.value.length;
  const end = el?.selectionEnd ?? text.value.length;
  if (text.value.length - (end - start) + emoji.length > MAX_LENGTH) return;
  text.value = text.value.slice(0, start) + emoji + text.value.slice(end);
  void nextTick(() => {
    const caret = start + emoji.length;
    el?.setSelectionRange(caret, caret);
    resize();
  });
};

const sendSticker = (key: string) => {
  pickerOpen.value = false;
  emit("sticker", key);
  input.value?.focus();
};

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

// ===== 图片：选的、粘贴的、拖进来的先放在输入框上面，发送时先发图（一张一条）再发文字 =====

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];
/** 一次最多带几张 */
const MAX_ATTACHMENTS = 9;

type Attachment = { key: number; file: File; preview: string };
const attachments = ref<Attachment[]>([]);
const fileInput = ref<HTMLInputElement | null>(null);
let attachmentKey = 0;

const addImages = (files: File[]) => {
  if (!files.length) return;
  const refusal = lock.value || stickerRefusal.value;
  if (refusal) {
    message.warning(refusal);
    return;
  }
  const images = files.filter((file) => IMAGE_TYPES.includes(file.type));
  if (images.length < files.length) {
    message.warning("只支持 PNG、JPEG、GIF、WebP 图片");
  }
  const room = MAX_ATTACHMENTS - attachments.value.length;
  if (images.length > room) message.warning(`一次最多 ${MAX_ATTACHMENTS} 张`);
  images.slice(0, Math.max(0, room)).forEach((file) => {
    attachmentKey += 1;
    attachments.value.push({
      key: attachmentKey,
      file,
      preview: URL.createObjectURL(file),
    });
  });
  input.value?.focus();
};

const removeAttachment = (key: number) => {
  const item = attachments.value.find((attachment) => attachment.key === key);
  if (item) URL.revokeObjectURL(item.preview);
  attachments.value = attachments.value.filter(
    (attachment) => attachment.key !== key
  );
};

const pickImages = () => {
  if (stickerRefusal.value) {
    message.warning(stickerRefusal.value);
    return;
  }
  fileInput.value?.click();
};

const onFilesChosen = (event: Event) => {
  const target = event.target as HTMLInputElement;
  addImages(Array.from(target.files ?? []));
  target.value = "";
};

/** 粘贴截图：只有图片时收进来；同时有文字（比如从表格复制）就照常粘贴文字 */
const onPaste = (event: ClipboardEvent) => {
  const data = event.clipboardData;
  const files = Array.from(data?.files ?? []).filter((file) =>
    file.type.startsWith("image/")
  );
  if (!files.length || data?.getData("text/plain")) return;
  event.preventDefault();
  addImages(files);
};

onBeforeUnmount(() =>
  attachments.value.forEach((item) => URL.revokeObjectURL(item.preview))
);

const submit = () => {
  const value = text.value;
  if (!value.trim() && !attachments.value.length) return;
  attachments.value.forEach((item) => {
    emit("image", item.file);
    URL.revokeObjectURL(item.preview);
  });
  attachments.value = [];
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

defineExpose({ fill, focus, addImages });
</script>

<style scoped>
.composer {
  position: relative;
  display: flex;
  flex-wrap: wrap;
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

.attach.on {
  background: var(--fill);
  color: var(--ink);
}

/* 表情面板贴在输入框上面，左边对齐 */
/* 要发的图：输入框上面一行缩略图 */
.attachments {
  order: -1;
  flex: 0 0 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 2px 2px 4px;
  list-style: none;
}

.attachment {
  position: relative;
  width: 64px;
  height: 64px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--fill);
}

.attachment img {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: inherit;
  object-fit: cover;
}

.attachment .remove {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 2px solid var(--panel);
  border-radius: 50%;
  background: var(--ink);
  color: var(--panel);
  cursor: pointer;
}

.file-input {
  display: none;
}

.emoji-panel {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  z-index: 20;
}

.picker-enter-active,
.picker-leave-active {
  transition: opacity var(--motion-fast) ease,
    transform var(--motion-standard) var(--ease-out);
}

.picker-enter-from,
.picker-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .picker-enter-active,
  .picker-leave-active {
    transition: none;
  }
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
