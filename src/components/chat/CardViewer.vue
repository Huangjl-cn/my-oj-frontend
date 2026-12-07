<template>
  <aside class="card-viewer" :aria-label="`${meta.label}：${heading}`">
    <header class="viewer-head">
      <button
        class="icon-btn"
        type="button"
        :data-tip="backLabel"
        :aria-label="backLabel"
        @click="emit('close')"
      >
        <AppIcon
          :name="backLabel === '返回' ? 'chevron-left' : 'close'"
          :size="18"
        />
      </button>
      <div class="viewer-title">
        <span class="kind">{{ meta.label }}</span>
        <strong :title="heading">{{ heading }}</strong>
      </div>
      <router-link
        v-if="pageLink"
        class="icon-btn"
        :to="pageLink"
        data-tip="打开页面"
        aria-label="打开页面"
      >
        <AppIcon name="external-link" :size="17" />
      </router-link>
    </header>

    <div class="viewer-body">
      <p v-if="loading" class="hint">加载中…</p>
      <p v-else-if="error" class="hint">{{ error }}</p>

      <template v-else-if="card.type === 'note' && note">
        <p class="byline">
          <template v-if="note.owner">{{ note.owner.name }} · </template>
          <template v-if="note.questionTitle"
            >{{ note.questionTitle }} · </template
          >更新于 {{ formatDateTime(note.updateTime) }}
        </p>
        <MdViewer :value="note.content || ''" />
        <p v-if="!note.content.trim()" class="hint">还没有内容</p>
      </template>

      <template v-else-if="card.type === 'solution'">
        <MdViewer v-if="solution" :value="solution" />
        <p v-else class="hint">还没有题解</p>
      </template>

      <SubmissionDetail
        v-else-if="card.type === 'submission' && submissionTab"
        :tab="submissionTab"
        :language-options="languageOptions"
      />
    </div>
  </aside>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  defineEmits,
  defineProps,
  onMounted,
  PropType,
  ref,
} from "vue";

import SubmissionDetail from "@/components/problem/SubmissionDetail.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import type { SubmissionTab } from "@/composables/problem/useMySubmissions";
import { CARD_META, ChatCard } from "@/services/chatCards";
import { loadNote, Note } from "@/services/note";
import {
  getQuestionSubmitRank,
  requestQuestionSubmit,
} from "@/services/questionSubmit";
import {
  getSupportedLanguageOptions,
  LanguageOption,
} from "@/services/questionStarterCode";
import { toGeneratedApiId } from "@/services/apiId";
import { formatDateTime } from "@/utils/dateTime";
import { QuestionControllerService } from "../../../generated";

const MdViewer = defineAsyncComponent(
  () => import("@/components/editor/MdViewer.vue")
);

/**
 * 聊天页右边看笔记、提交、题解，不用离开聊天；右上角可以去原来的页面
 */
const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
  /** 从「分享过的」点开的：左上角是返回 */
  fromList: { type: Boolean, default: false },
});

const emit = defineEmits<{
  (event: "close"): void;
}>();

const meta = computed(() => CARD_META[props.card.type]);
const backLabel = computed(() => (props.fromList ? "返回" : "关闭"));
const loading = ref(true);
const error = ref("");
const note = ref<Note | null>(null);
const solution = ref("");
const submissionTab = ref<SubmissionTab | null>(null);
const languageOptions = ref<LanguageOption[]>([]);

const heading = computed(() => {
  if (props.card.type === "note") return note.value?.title || props.card.title;
  if (props.card.type === "solution") return `${props.card.title} 的题解`;
  return props.card.questionTitle || props.card.title;
});

const pageLink = computed(() => {
  switch (props.card.type) {
    case "note":
      return `/notes?id=${props.card.id}`;
    case "solution":
      return `/problem/${props.card.id}`;
    case "submission":
      return props.card.questionId ? `/problem/${props.card.questionId}` : "";
    default:
      return "";
  }
});

const failure = (cause: unknown, fallback: string) =>
  cause instanceof Error && cause.message ? cause.message : fallback;

const loadSubmission = async () => {
  const [detail, options] = await Promise.all([
    requestQuestionSubmit(props.card.id).promise,
    getSupportedLanguageOptions().catch(() => [] as LanguageOption[]),
  ]);
  if (!detail) throw new Error("提交不存在");
  languageOptions.value = options;
  submissionTab.value = {
    key: `submission:${props.card.id}`,
    id: props.card.id,
    label: "",
    detail,
    loading: false,
    error: "",
    rankLoading: false,
    rankError: "",
  };
  if (props.card.judgeResult !== "accepted") return;
  submissionTab.value = { ...submissionTab.value, rankLoading: true };
  try {
    const rank = await getQuestionSubmitRank(props.card.id);
    submissionTab.value = { ...submissionTab.value, rank, rankLoading: false };
  } catch {
    submissionTab.value = {
      ...submissionTab.value,
      rankLoading: false,
      rankError: "排名暂不可用",
    };
  }
};

onMounted(async () => {
  try {
    if (props.card.type === "note") {
      note.value = await loadNote(props.card.id);
    } else if (props.card.type === "solution") {
      const response = await QuestionControllerService.getQuestionSolution(
        toGeneratedApiId(props.card.id)
      );
      if (response.code !== 0) {
        throw new Error(response.message || "题解没加载出来");
      }
      solution.value = response.data?.answer ?? "";
    } else if (props.card.type === "submission") {
      await loadSubmission();
    }
  } catch (cause) {
    error.value = failure(cause, "没加载出来");
  } finally {
    loading.value = false;
  }
});
</script>

<style scoped>
.card-viewer {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 和聊天顶栏一样高、对齐 */
.viewer-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  margin: 18px 18px 10px 14px;
}

.viewer-title {
  flex: 1;
  min-width: 0;
  display: grid;
}

.viewer-title .kind {
  color: var(--faint);
  font-size: 12px;
}

.viewer-title strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 15px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.viewer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 22px 22px;
}

.byline {
  margin: 0 0 12px;
  color: var(--faint);
  font-size: 12.5px;
}

.hint {
  margin: 40px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}
</style>
