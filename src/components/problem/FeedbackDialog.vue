<template>
  <ConfirmDialog
    :visible="visible"
    title="反馈问题"
    :message="questionTitle"
    icon="message-alert"
    confirm-text="提交"
    :confirm-disabled="!!problem || sending || uploading > 0"
    @update:visible="(value) => emit('update:visible', value)"
    @confirm="submit"
  >
    <div class="feedback-form">
      <div class="types" role="radiogroup" aria-label="哪里有问题">
        <button
          v-for="item in FEEDBACK_TYPES"
          :key="item.value"
          :class="['type', { on: draft.type === item.value }]"
          type="button"
          role="radio"
          :aria-checked="draft.type === item.value"
          @click="draft.type = item.value"
        >
          {{ item.label }}
        </button>
      </div>
      <textarea
        v-model="draft.content"
        class="content"
        rows="4"
        :maxlength="FEEDBACK_CONTENT_MAX"
        placeholder="哪里有问题，可以粘贴截图"
        aria-label="说明"
        @paste="onPaste"
      ></textarea>
      <div class="shots">
        <span v-for="(url, index) in draft.images" :key="url" class="shot">
          <img :src="url" alt="截图" />
          <button
            class="remove"
            type="button"
            aria-label="去掉这张截图"
            @click="draft.images.splice(index, 1)"
          >
            <AppIcon name="close" :size="12" />
          </button>
        </span>
        <span v-for="index in uploading" :key="`up-${index}`" class="shot busy">
          <AppIcon name="spinner" :size="16" class="spin" />
        </span>
        <button
          v-if="draft.images.length + uploading < FEEDBACK_IMAGES_MAX"
          class="shot add tip-up"
          type="button"
          data-tip="添加截图"
          aria-label="添加截图"
          @click="fileInput?.click()"
        >
          <AppIcon name="image" :size="18" />
        </button>
        <input
          ref="fileInput"
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          hidden
          @change="onPick"
        />
      </div>

      <div v-if="history.length" class="history">
        <h3>我的反馈</h3>
        <div v-for="item in history" :key="item.id" class="past">
          <div class="past-top">
            <span class="chip">{{ item.typeText }}</span>
            <span :class="['state', `s${item.status}`]">
              {{ FEEDBACK_STATUS_TEXT[item.status] }}
            </span>
            <time>{{ formatListTime(item.createTime) }}</time>
          </div>
          <p class="past-content">{{ item.content }}</p>
          <p v-if="item.reply" class="past-reply">{{ item.reply }}</p>
        </div>
      </div>
    </div>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, defineEmits, defineProps, reactive, ref, watch } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { ApiId } from "@/services/apiId";
import { formatListTime } from "@/services/chat";
import {
  Feedback,
  FEEDBACK_CONTENT_MAX,
  FEEDBACK_IMAGES_MAX,
  FEEDBACK_STATUS_TEXT,
  FEEDBACK_TYPES,
  FeedbackDraft,
  feedbackProblem,
  loadMyFeedback,
  submitFeedback,
} from "@/services/feedback";
import { uploadImage } from "@/services/image";

/** 题目反馈：选类型、写说明、带最多 3 张截图；下面是我以前对这道题的反馈和回复 */
const props = defineProps({
  visible: { type: Boolean, required: true },
  questionId: { type: [String, Number], required: true },
  questionTitle: { type: String, default: "" },
  /** 编辑器里正在用的语言，一起带上（用例、初始代码的问题常和语言有关） */
  language: { type: String, default: "" },
});

const emit = defineEmits<{ (event: "update:visible", value: boolean): void }>();

const draft = reactive<FeedbackDraft>({ type: "", content: "", images: [] });
const uploading = ref(0);
const sending = ref(false);
const history = ref<Feedback[]>([]);
const fileInput = ref<HTMLInputElement | null>(null);

const problem = computed(() => feedbackProblem(draft));

watch(
  () => props.visible,
  async (open) => {
    if (!open) return;
    draft.type = "";
    draft.content = "";
    draft.images = [];
    history.value = [];
    try {
      history.value = (await loadMyFeedback(props.questionId as ApiId)).slice(
        0,
        3
      );
    } catch {
      // 看不到以前的反馈不影响这次反馈
    }
  },
  { immediate: true }
);

const upload = async (files: File[]) => {
  const room = FEEDBACK_IMAGES_MAX - draft.images.length - uploading.value;
  const picked = files.filter((file) => file.type.startsWith("image/"));
  if (picked.length > room)
    message.warning(`最多 ${FEEDBACK_IMAGES_MAX} 张截图`);
  for (const file of picked.slice(0, Math.max(0, room))) {
    uploading.value += 1;
    try {
      draft.images.push(await uploadImage(file, "feedback"));
    } catch (error) {
      message.error(error instanceof Error ? error.message : "上传失败");
    } finally {
      uploading.value -= 1;
    }
  }
};

const onPick = (event: Event) => {
  const input = event.target as HTMLInputElement;
  void upload(Array.from(input.files ?? []));
  input.value = "";
};

const onPaste = (event: ClipboardEvent) => {
  const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
    file.type.startsWith("image/")
  );
  if (!files.length) return;
  event.preventDefault();
  void upload(files);
};

const submit = async () => {
  if (problem.value || sending.value || uploading.value) return;
  sending.value = true;
  try {
    await submitFeedback(props.questionId as ApiId, draft, props.language);
    message.success("已反馈，谢谢");
    emit("update:visible", false);
  } catch (error) {
    message.error(error instanceof Error ? error.message : "反馈失败");
  } finally {
    sending.value = false;
  }
};
</script>

<style scoped>
.feedback-form {
  display: grid;
  gap: 12px;
}

.types {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.type {
  padding: 6px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--panel);
  color: var(--body);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background var(--motion-fast) ease,
    border-color var(--motion-fast) ease;
}

.type:hover {
  background: var(--fill);
}

.type.on {
  border-color: var(--ink);
  background: var(--fill);
  color: var(--ink);
}

.content {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--panel);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
  resize: vertical;
}

.content:focus-visible {
  outline: none;
  border-color: var(--line-strong);
  box-shadow: var(--focus-ring);
}

.shots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.shot {
  position: relative;
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--fill);
  color: var(--muted);
}

.shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.shot.add {
  border-style: dashed;
  font: inherit;
  cursor: pointer;
}

.shot.add:hover {
  border-color: var(--line-strong);
  color: var(--ink);
}

.remove {
  position: absolute;
  top: 3px;
  right: 3px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgb(0 0 0 / 55%);
  color: #fff;
  cursor: pointer;
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.history {
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.history h3 {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 600;
}

.past {
  display: grid;
  gap: 4px;
}

.past-top {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.past-top time {
  margin-left: auto;
  color: var(--faint);
}

.chip {
  padding: 0 7px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--muted);
  font-size: 11.5px;
  line-height: 18px;
}

.state {
  color: var(--muted);
}

.state.s1 {
  color: var(--success);
}

.past-content,
.past-reply {
  margin: 0;
  overflow: hidden;
  color: var(--body);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.past-reply {
  padding-left: 8px;
  border-left: 2px solid var(--line-strong);
  color: var(--muted);
  white-space: normal;
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
