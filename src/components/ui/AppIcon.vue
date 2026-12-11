<template>
  <svg
    :class="['app-icon', { spinning: name === 'spinner' }]"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    v-html="ICONS[name]"
  />
</template>

<script setup lang="ts">
import { defineProps, PropType } from "vue";

import { AppIconName, ICONS } from "@/components/ui/icons";

defineProps({
  name: { type: String as PropType<AppIconName>, required: true },
  size: { type: Number, default: 18 },
  strokeWidth: { type: Number, default: 1.8 },
});
</script>

<style scoped>
.app-icon {
  display: block;
  flex: none;
}

/* 转圈图标自己转：用到它的地方不用再加动画 */
.app-icon.spinning {
  animation: app-icon-spin 0.9s linear infinite;
}

@keyframes app-icon-spin {
  to {
    transform: rotate(360deg);
  }
}

/* 「减少动画」时转慢一点，不停：它表示正在处理，停住的圈看着像卡死了 */
@media (prefers-reduced-motion: reduce) {
  .app-icon.spinning {
    animation-duration: 2s;
  }
}
</style>
