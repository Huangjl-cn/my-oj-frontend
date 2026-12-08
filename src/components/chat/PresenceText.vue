<template>
  <span v-if="text" :class="['presence-text', { online }]">
    <span v-if="online" class="dot" aria-hidden="true" />{{ text }}
  </span>
</template>

<script setup lang="ts">
import { computed, defineProps, withDefaults } from "vue";

import { usePresence } from "@/composables/usePresence";

/**
 * 「在线」（前面一个绿点）或「3 天前来过」；看不到就什么都不显示
 */
const props = withDefaults(defineProps<{ userId?: string }>(), {
  userId: "",
});

const presence = usePresence();
const text = computed(() => presence.textOf(props.userId));
const online = computed(() => presence.isOnline(props.userId));
</script>

<style scoped>
.presence-text {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  color: var(--faint);
  font-size: 12px;
  white-space: nowrap;
}

.presence-text.online {
  color: var(--muted);
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--success);
}
</style>
