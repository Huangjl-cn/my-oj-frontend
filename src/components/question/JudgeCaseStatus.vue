<template>
  <span :class="['case-status', status.level]">
    <span class="dot" aria-hidden="true">
      <AppIcon v-if="status.level === 'ok'" name="check" :size="11" />
      <template v-else-if="status.level === 'error' || status.level === 'warn'">
        !
      </template>
    </span>
    <span class="text">
      {{ status.text }}
      <span v-if="status.detail" class="detail">{{ status.detail }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { defineProps } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { CaseStatus } from "@/composables/useJudgeCases";

defineProps<{ status: CaseStatus }>();
</script>

<style scoped>
.case-status {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  line-height: 22px;
}

.dot {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 3px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.detail {
  display: block;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.ok {
  color: var(--success);
}

.ok .dot {
  background: var(--success);
}

.error {
  color: var(--danger);
}

.error .dot {
  background: var(--danger);
}

.warn {
  color: var(--warning);
}

.warn .dot {
  background: var(--warning);
}

.idle,
.loading {
  color: var(--muted);
}

.idle .dot {
  border: 1.5px solid var(--faint);
}

.running {
  color: var(--info);
}

.running .dot,
.loading .dot {
  border: 2px solid color-mix(in srgb, var(--info) 20%, transparent);
  border-top-color: var(--info);
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 「减少动画」时转慢一点，不停：停住的圈看着像卡死了 */
@media (prefers-reduced-motion: reduce) {
  .running .dot,
  .loading .dot {
    animation-duration: 2s;
  }
}
</style>
