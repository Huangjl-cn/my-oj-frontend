<template>
  <section class="detail">
    <p v-if="tab.loading" class="hint">正在加载提交详情…</p>
    <p v-else-if="tab.error" class="hint error">{{ tab.error }}</p>
    <template v-else-if="tab.detail">
      <header>
        <span :class="['verdict', presentation.tone]">
          {{ presentation.label }}
        </span>
        <span class="lang">{{
          getLanguageText(tab.detail.language, languageOptions)
        }}</span>
        <time class="num">{{ formatDateTime(tab.detail.createTime) }}</time>
        <span
          v-if="(posterable && passed) || (shareable && finished)"
          class="head-actions"
        >
          <button
            v-if="posterable && passed"
            class="icon-btn tip-down tip-end"
            type="button"
            data-tip="生成海报"
            aria-label="生成海报"
            @click="poster"
          >
            <AppIcon name="image" :size="17" />
          </button>
          <button
            v-if="shareable && finished"
            class="icon-btn tip-down tip-end"
            type="button"
            data-tip="发给好友"
            aria-label="发给好友"
            @click="share"
          >
            <AppIcon name="share" :size="17" />
          </button>
        </span>
      </header>

      <div class="metrics">
        <div>
          <span>用时</span>
          <strong class="num"
            >{{ tab.detail.judgeInfo?.time ?? "--" }} ms</strong
          >
        </div>
        <div>
          <span>内存</span>
          <strong class="num">{{
            formatJudgeMemory(tab.detail.judgeInfo?.memory)
          }}</strong>
        </div>
      </div>

      <SubmissionRankRings
        v-if="presentation.tone === 'passed'"
        :rank="tab.rank"
        :loading="tab.rankLoading"
        :error="tab.rankError"
        comparison-label="超过同语言提交"
      />

      <div v-if="presentation.message" class="block">
        <h3>判题信息</h3>
        <div class="diagnostic">
          <div class="message-head">
            <strong :class="presentation.tone">{{ messageParts.title }}</strong>
            <FailedCaseDownload
              :submission-id="tab.detail.id"
              :judge-info="tab.detail.judgeInfo"
            />
          </div>
          <pre v-if="messageParts.details">{{ messageParts.details }}</pre>
        </div>
      </div>

      <div class="block">
        <h3>代码</h3>
        <CodeBlock
          :code="tab.detail.code || ''"
          :language="tab.detail.language ?? ''"
        />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, defineProps, PropType } from "vue";

import FailedCaseDownload from "@/components/question/FailedCaseDownload.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import SubmissionRankRings from "@/components/question/SubmissionRankRings.vue";
import { SubmissionTab } from "@/composables/problem/useMySubmissions";
import { openSubmissionPoster } from "@/composables/usePoster";
import { openShare } from "@/composables/useShare";
import {
  formatJudgeMemory,
  getJudgeResultPresentation,
  getSubmissionRankPercent,
  splitJudgeMessage,
} from "@/services/questionSubmit";
import {
  getLanguageShortText,
  getLanguageText,
  LanguageOption,
} from "@/services/questionStarterCode";
import { formatDateTime } from "@/utils/dateTime";

const CodeBlock = defineAsyncComponent(
  () => import("@/components/editor/CodeBlock.vue")
);

const props = defineProps({
  tab: { type: Object as PropType<SubmissionTab>, required: true },
  languageOptions: {
    type: Array as PropType<LanguageOption[]>,
    default: () => [],
  },
  /** 显示「发给好友」（判完的才有） */
  shareable: { type: Boolean, default: false },
  /** 分享卡片上的题目名 */
  questionTitle: { type: String, default: "" },
  /** 显示「生成海报」（自己通过的提交才有） */
  posterable: { type: Boolean, default: false },
  /** 海报上的难度和标签 */
  questionTags: { type: Array as PropType<string[]>, default: () => [] },
});

const finished = computed(
  () => props.tab.detail?.status === 2 || props.tab.detail?.status === 3
);
const share = () =>
  openShare({
    type: "submission",
    id: String(props.tab.id),
    title: props.questionTitle || "提交",
  });

const poster = () => {
  const detail = props.tab.detail;
  if (!detail) return;
  openSubmissionPoster({
    questionId: String(detail.questionId),
    title: props.questionTitle,
    tags: props.questionTags,
    language: getLanguageShortText(detail.language, props.languageOptions),
    time: detail.judgeInfo?.time,
    memory: detail.judgeInfo?.memory,
    beatPercent: getSubmissionRankPercent(
      props.tab.rank?.timeBeaten,
      props.tab.rank?.timeTotal
    ),
    date: detail.createTime ? new Date(detail.createTime) : new Date(),
  });
};

const presentation = computed(() =>
  getJudgeResultPresentation(props.tab.detail ?? undefined)
);
const passed = computed(() => presentation.value.tone === "passed");
const messageParts = computed(() =>
  splitJudgeMessage(presentation.value.message)
);
</script>

<style scoped>
.detail {
  display: grid;
  gap: 18px;
  padding: 22px 24px 30px;
}

.hint {
  margin: 0;
  color: var(--muted);
}

.hint.error {
  color: var(--danger);
}

header {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

header .head-actions {
  display: flex;
  align-self: center;
  margin: -6px -8px -6px auto;
}

.verdict {
  font-size: 20px;
  font-weight: 700;
}

.verdict.passed,
.diagnostic .passed {
  color: var(--success);
}

.verdict.failed,
.diagnostic .failed {
  color: var(--danger);
}

.verdict.pending {
  color: var(--muted);
}

.lang {
  color: var(--ink);
  font-weight: 500;
}

header time {
  margin-left: auto;
  color: var(--faint);
  font-size: 12.5px;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.metrics div {
  display: grid;
  gap: 2px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--fill);
}

.metrics span {
  color: var(--faint);
  font-size: 12px;
}

.metrics strong {
  color: var(--ink);
  font-size: 18px;
  font-weight: 600;
}

.block {
  display: grid;
  gap: 8px;
}

h3 {
  margin: 0;
  color: var(--ink);
  font-size: 14px;
  font-weight: 700;
}

.message-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}

.diagnostic {
  display: grid;
  gap: 6px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--fill);
}

.diagnostic pre {
  margin: 0;
  color: var(--ink);
  font: 12.5px/1.6 var(--font-mono);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
