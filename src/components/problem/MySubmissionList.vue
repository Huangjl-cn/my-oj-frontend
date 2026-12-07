<template>
  <section class="mine">
    <header>
      <h2>我的提交</h2>
      <button
        class="icon-btn tip-down"
        type="button"
        data-tip="刷新"
        aria-label="刷新提交记录"
        :disabled="loading"
        @click="emit('refresh')"
      >
        <AppIcon name="refresh" :size="17" />
      </button>
    </header>

    <p v-if="loading && !items.length" class="hint">正在加载…</p>
    <p v-else-if="error" class="hint error">{{ error }}</p>
    <div v-else-if="!items.length" class="hint empty">
      <CompanionAvatar :size="44" mood="encouraging" />
      还没有提交过，写好了点右上角的提交
    </div>
    <div v-else :class="['rows', { stale: loading }]">
      <button
        v-for="item in items"
        :key="String(item.id)"
        class="row"
        type="button"
        @click="emit('open', item)"
      >
        <span :class="['verdict', presentation(item).tone]">
          {{ presentation(item).label }}
        </span>
        <span
          class="lang"
          :title="getLanguageText(item.language, languageOptions)"
          >{{ getLanguageShortText(item.language, languageOptions) }}</span
        >
        <span class="metric ms num">{{ item.judgeInfo?.time ?? "--" }} ms</span>
        <span class="metric mem num">{{
          formatJudgeMemory(item.judgeInfo?.memory)
        }}</span>
        <time class="num">{{ formatSubmissionTime(item.createTime) }}</time>
      </button>
    </div>

    <UiPagination
      class="pager"
      :current="page"
      :total="total"
      :page-size="pageSize"
      @change="emit('page', $event)"
    />
  </section>
</template>

<script setup lang="ts">
import { defineEmits, defineProps, PropType } from "vue";

import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiPagination from "@/components/ui/UiPagination.vue";
import {
  formatJudgeMemory,
  getJudgeResultPresentation,
} from "@/services/questionSubmit";
import {
  getLanguageShortText,
  getLanguageText,
  LanguageOption,
} from "@/services/questionStarterCode";
import { QuestionSubmitSummaryVO } from "../../../generated";

defineProps({
  items: {
    type: Array as PropType<QuestionSubmitSummaryVO[]>,
    required: true,
  },
  loading: { type: Boolean, default: false },
  error: { type: String, default: "" },
  page: { type: Number, required: true },
  total: { type: Number, required: true },
  pageSize: { type: Number, required: true },
  languageOptions: {
    type: Array as PropType<LanguageOption[]>,
    default: () => [],
  },
});

const emit = defineEmits<{
  (event: "open", submission: QuestionSubmitSummaryVO): void;
  (event: "refresh"): void;
  (event: "page", page: number): void;
}>();

const presentation = (item: QuestionSubmitSummaryVO) =>
  getJudgeResultPresentation(item);

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const formatSubmissionTime = (value?: string) => {
  if (!value) return "--";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : timeFormatter.format(date);
};
</script>

<style scoped>
/* 这块放在可以拖宽拖窄的题面面板里，按自己的宽度（容器查询）决定显示几列，不看窗口宽度 */
.mine {
  container: mine / inline-size;
  padding: 18px 12px 20px;
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px 0 14px;
  margin-bottom: 8px;
}

h2 {
  margin: 0;
  color: var(--ink);
  font-size: 17px;
  font-weight: 700;
}

.hint {
  margin: 0;
  padding: 28px 14px;
  color: var(--muted);
  font-size: 13.5px;
}

.hint.error {
  color: var(--danger);
}

.hint.empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  text-align: center;
}

/* 列定义在 .rows 上，每一行用 subgrid 沿用：结果、数字、时间多宽给多宽，语言拿剩下的，放不下就省略 */
.rows {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) max-content max-content max-content;
  column-gap: 10px;
  transition: opacity var(--motion-fast) ease;
}

.rows.stale {
  opacity: 0.55;
}

.row {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 6px 14px;
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--body);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

/* 分隔线和文字左右对齐、两头是直的 */
.row + .row {
  background: linear-gradient(var(--line), var(--line)) center top /
    calc(100% - 28px) 1px no-repeat;
}

.row:hover,
.row:focus-visible {
  background: var(--fill);
}

.row:hover + .row,
.row:focus-visible + .row {
  background: transparent;
}

/* 格子比内容窄时裁掉、末尾省略号，不画到隔壁格子里 */
.row > * {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.verdict {
  font-weight: 600;
}

.verdict.passed {
  color: var(--success);
}

.verdict.failed {
  color: var(--danger);
}

.verdict.pending {
  color: var(--muted);
}

.metric,
time {
  color: var(--muted);
}

time {
  text-align: right;
}

.pager {
  padding-top: 12px;
}

/* 窄了先不显示内存，再窄连用时也不显示；藏掉的列要同时从列定义里减掉 */
@container mine (max-width: 400px) {
  .rows {
    grid-template-columns: max-content minmax(0, 1fr) max-content max-content;
  }

  .mem {
    display: none;
  }
}

@container mine (max-width: 330px) {
  .rows {
    grid-template-columns: max-content minmax(0, 1fr) max-content;
  }

  .ms {
    display: none;
  }
}
</style>
