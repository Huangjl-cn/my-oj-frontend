<template>
  <div class="diff-lines">
    <div class="diff-scroll">
      <div class="diff-body">
        <template v-for="(line, index) in diff.lines" :key="index">
          <div v-if="line.type === 'gap'" class="diff-gap" aria-label="省略">
            ⋯
          </div>
          <div v-else :class="['diff-row', line.type]">
            <span class="diff-no">{{ line.newLine ?? line.oldLine }}</span>
            <span class="diff-sign" aria-hidden="true">{{
              SIGNS[line.type]
            }}</span>
            <span class="diff-text">{{ line.text || " " }}</span>
          </div>
        </template>
      </div>
    </div>
    <p v-if="diff.truncated" class="diff-more">
      只显示前 {{ diff.lines.length }} 行
    </p>
  </div>
</template>

<script setup lang="ts">
import { defineProps, PropType } from "vue";

import { DiffLineType, LineDiff } from "@/services/lineDiff";

/** 逐行改动：红色是删掉的，绿色是加上的，前后几行没变的是上下文 */
defineProps({
  diff: { type: Object as PropType<LineDiff>, required: true },
});

const SIGNS: Record<DiffLineType, string> = {
  keep: " ",
  del: "−",
  add: "+",
  gap: "",
};
</script>

<style scoped>
.diff-lines {
  min-width: 0;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: var(--code-surface);
}

.diff-scroll {
  max-height: 320px;
  overflow: auto;
}

/* 行的底色要铺满最长的那一行，所以里面再包一层按内容撑开 */
.diff-body {
  display: inline-block;
  min-width: 100%;
  padding: 6px 0;
  color: var(--code-ink);
  font: 12px/1.65 var(--font-mono);
}

.diff-row {
  display: flex;
  white-space: pre;
}

.diff-no {
  flex: none;
  min-width: 4ch;
  padding: 0 8px 0 10px;
  color: var(--faint);
  text-align: right;
  user-select: none;
}

.diff-sign {
  flex: none;
  width: 2ch;
  user-select: none;
}

.diff-text {
  padding-right: 12px;
}

.diff-row.del {
  background: color-mix(in srgb, var(--danger) 11%, transparent);
}

.diff-row.add {
  background: color-mix(in srgb, var(--success) 12%, transparent);
}

.diff-row.del .diff-sign,
.diff-row.del .diff-no {
  color: var(--danger);
}

.diff-row.add .diff-sign,
.diff-row.add .diff-no {
  color: var(--success);
}

.diff-gap {
  padding: 0 10px;
  color: var(--faint);
  user-select: none;
}

.diff-more {
  margin: 0;
  padding: 0 12px 8px;
  color: var(--faint);
  font-size: 11.5px;
}
</style>
