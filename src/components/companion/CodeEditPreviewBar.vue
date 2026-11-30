<template>
  <div class="preview-bar" role="region" aria-label="代码修改建议">
    <div class="preview-copy">
      <p class="preview-title">
        <strong>{{ title }}</strong>
        <span v-if="stats" class="preview-stats num">
          <span class="added">+{{ stats.added }}</span>
          <span class="removed">−{{ stats.removed }}</span>
        </span>
      </p>
      <ul v-if="reasons.length" class="preview-reasons">
        <li v-for="item in reasons" :key="item.key">
          <span v-if="item.line" class="reason-line num">{{ item.line }}</span>
          {{ item.text }}
        </li>
      </ul>
      <p v-if="warning" class="preview-warning">{{ warning }}</p>
    </div>
    <div class="preview-actions">
      <button
        class="preview-btn secondary"
        type="button"
        @click="emit('reject')"
      >
        拒绝
      </button>
      <button
        class="preview-btn primary"
        type="button"
        :disabled="preview.resolution.applied === 0"
        @click="emit('apply')"
      >
        接受
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineEmits, defineProps, withDefaults } from "vue";

import { CodePreview } from "@/composables/useCompanion";
import {
  describeProposal,
  hasRewrite,
  proposalStats,
} from "@/services/codeEditProposal";

/** 编辑器打开对比时上方的一条：鸭鸭改了哪里、为什么，拒绝或接受 */
const props = withDefaults(
  defineProps<{
    preview: CodePreview;
    name?: string;
  }>(),
  { name: "鸭鸭" }
);

const emit = defineEmits<{
  (event: "apply"): void;
  (event: "reject"): void;
}>();

const title = computed(() => {
  const proposal = props.preview.proposal;
  if (hasRewrite(proposal)) return `${props.name}整体替换了代码`;
  return `${props.name}改了${describeProposal(proposal)}`;
});

const stats = computed(() => proposalStats(props.preview.proposal));

const reasons = computed(() => {
  const { edits } = props.preview.proposal;
  const many = edits.length > 1 && !hasRewrite(props.preview.proposal);
  return edits
    .map((edit, index) => ({
      key: index,
      line: many ? `第 ${edit.startLine} 行` : "",
      text: edit.reason?.trim() ?? "",
    }))
    .filter((item) => item.text);
});

const warning = computed(() => {
  const { resolution } = props.preview;
  if (resolution.applied === 0) return "代码已变，改不上了";
  if (resolution.needsOverwriteConfirm) return "会覆盖你后来的改动";
  if (resolution.failed.length) {
    return `有 ${resolution.failed.length} 处对不上，会跳过`;
  }
  return "";
});
</script>

<style scoped>
/* 编辑器上方的预览条：浅灰底，和判题结果条一个样子 */
.preview-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-shrink: 0;
  margin: 10px 10px 0;
  padding: 10px 10px 10px 16px;
  border-radius: 14px;
  background: var(--fill);
  color: var(--body);
}

.preview-copy {
  min-width: 0;
  font-size: 13px;
  line-height: 1.6;
}

.preview-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 0;
}

.preview-title strong {
  color: var(--ink);
  font-weight: 600;
}

.preview-stats {
  display: inline-flex;
  gap: 6px;
  font-family: var(--font-mono);
  font-size: 12px;
}

.added {
  color: var(--success);
}

.removed {
  color: var(--danger);
}

/* 理由多的时候在条里滚动，不把编辑器挤没 */
.preview-reasons {
  max-height: 96px;
  margin: 2px 0 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  color: var(--body);
}

.reason-line {
  margin-right: 6px;
  color: var(--faint);
  font-size: 12px;
}

.preview-warning {
  margin: 4px 0 0;
  color: var(--warning);
}

.preview-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.preview-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.preview-btn.secondary {
  color: var(--ink);
  background: var(--panel);
  border: 1px solid var(--line-strong);
}

.preview-btn.primary {
  color: var(--on-primary);
  background: var(--primary);
  border: 1px solid var(--primary);
}

.preview-btn:disabled {
  cursor: default;
  opacity: 0.45;
}
</style>
