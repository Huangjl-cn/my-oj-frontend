<template>
  <section :class="['edit-card', status]" aria-label="代码修改">
    <div class="card-head">
      <button
        class="card-toggle"
        type="button"
        :aria-expanded="canExpand ? expanded : undefined"
        :disabled="!canExpand"
        @click="expanded = !expanded"
      >
        <span class="card-icon" aria-hidden="true">
          <AppIcon name="code" :size="15" />
        </span>
        <span class="card-title">{{ title }}</span>
        <span v-if="stats" class="card-stats num">
          <span class="added">+{{ stats.added }}</span>
          <span class="removed">−{{ stats.removed }}</span>
        </span>
        <AppIcon
          v-if="canExpand"
          name="chevron-down"
          :size="14"
          :class="['chevron', { open: expanded }]"
        />
      </button>
      <span v-if="status === 'accepted'" class="card-state done">
        <AppIcon name="check" :size="14" />已接受
      </span>
      <span v-else-if="status === 'stale'" class="card-state">
        代码已变，改不上了
      </span>
      <span v-else-if="status === 'rejected'" class="card-state">已拒绝</span>
      <button
        v-if="status === 'pending' || status === 'rejected'"
        class="icon-btn sm tip-up tip-end"
        type="button"
        data-tip="在编辑器里对比"
        aria-label="在编辑器里对比"
        @click="emit('compare')"
      >
        <AppIcon name="columns" :size="15" />
      </button>
    </div>

    <ul v-if="reasons.length" class="card-reasons">
      <li v-for="item in reasons" :key="item.key">
        <span v-if="item.line" class="reason-line num">{{ item.line }}</span>
        {{ item.text }}
      </li>
    </ul>

    <div v-if="expanded && canExpand" class="card-diffs">
      <div v-for="item in diffs" :key="item.key" class="card-diff">
        <p v-if="diffs.length > 1" class="diff-caption">{{ item.label }}</p>
        <DiffLines :diff="item.diff" />
      </div>
    </div>

    <div v-if="status === 'pending'" class="card-actions">
      <button class="btn xs" type="button" @click="emit('reject')">拒绝</button>
      <button class="btn xs primary" type="button" @click="emit('accept')">
        接受
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, defineEmits, defineProps, ref, withDefaults } from "vue";

import DiffLines from "@/components/companion/DiffLines.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import {
  CodeEditStatus,
  describeProposal,
  editDiff,
  hasRewrite,
  proposalStats,
} from "@/services/codeEditProposal";
import { CodeEditProposal } from "@/services/companion";
import { LineDiff } from "@/services/lineDiff";

/**
 * 聊天里的一条代码修改：改了哪几行、加减几行、每处的理由，展开看逐行改动；
 * 还没处理时下面是「拒绝 / 接受」，处理过的显示结果。
 */
const props = withDefaults(
  defineProps<{
    proposal: CodeEditProposal;
    status?: CodeEditStatus;
  }>(),
  { status: "pending" }
);

const emit = defineEmits<{
  (event: "accept"): void;
  (event: "reject"): void;
  (event: "compare"): void;
}>();

const expanded = ref(false);

const title = computed(() => describeProposal(props.proposal));

const stats = computed(() => proposalStats(props.proposal));

const lineLabel = (line: number) => `第 ${line} 行`;

/** 每处的理由；多处时前面标上行号 */
const reasons = computed(() => {
  const many = props.proposal.edits.length > 1 && !hasRewrite(props.proposal);
  return props.proposal.edits
    .map((edit, index) => ({
      key: index,
      line: many ? lineLabel(edit.startLine) : "",
      text: edit.reason?.trim() ?? "",
    }))
    .filter((item) => item.text);
});

const diffs = computed(() =>
  props.proposal.edits
    .map((edit, index) => ({
      key: index,
      label: lineLabel(edit.startLine),
      diff: editDiff(edit),
    }))
    .filter(
      (item): item is { key: number; label: string; diff: LineDiff } =>
        !!item.diff?.lines.length
    )
);

const canExpand = computed(() => diffs.value.length > 0);
</script>

<style scoped>
/* 宽度跟着面板走：展开的长代码行在逐行改动里横向滚动，不把卡片撑宽 */
.edit-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  max-width: 100%;
  gap: 8px;
  padding: 8px 10px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.card-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px 2px 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.card-toggle:disabled {
  cursor: default;
}

.card-icon {
  width: 26px;
  height: 26px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  background: var(--fill);
  color: var(--ink);
}

.edit-card.accepted .card-icon {
  color: var(--success);
}

.card-title {
  overflow: hidden;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.edit-card.rejected .card-title,
.edit-card.stale .card-title {
  color: var(--muted);
}

.card-stats {
  display: inline-flex;
  gap: 6px;
  flex: none;
  font-family: var(--font-mono);
  font-size: 12px;
}

.added {
  color: var(--success);
}

.removed {
  color: var(--danger);
}

.chevron {
  flex: none;
  color: var(--faint);
  transition: transform var(--motion-fast) var(--ease-out);
}

.chevron.open {
  transform: rotate(180deg);
}

.card-state {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.card-state.done {
  color: var(--success);
}

.icon-btn.sm {
  width: 28px;
  height: 28px;
  color: var(--muted);
}

.card-reasons {
  display: grid;
  gap: 3px;
  margin: 0;
  padding: 0 2px;
  list-style: none;
  color: var(--body);
  font-size: 12.5px;
  line-height: 1.6;
}

.reason-line {
  margin-right: 6px;
  color: var(--faint);
  font-size: 12px;
}

.card-diffs {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.diff-caption {
  margin: 0 0 4px 2px;
  color: var(--faint);
  font-size: 11.5px;
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.btn.xs {
  height: 28px;
  padding: 0 14px;
  font-size: 12.5px;
}
</style>
