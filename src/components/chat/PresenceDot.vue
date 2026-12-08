<template>
  <span
    v-if="online"
    class="presence-dot"
    :style="{ '--dot-size': `${size}px` }"
    role="img"
    aria-label="在线"
  />
</template>

<script setup lang="ts">
import { computed, defineProps, withDefaults } from "vue";

import { usePresence } from "@/composables/usePresence";

/**
 * 头像右下角的绿点：好友在线时显示。父元素要 position: relative
 */
const props = withDefaults(defineProps<{ userId?: string; size?: number }>(), {
  userId: "",
  size: 10,
});

const presence = usePresence();
const online = computed(() => presence.isOnline(props.userId));
</script>

<style scoped>
.presence-dot {
  position: absolute;
  right: 0;
  bottom: 0;
  width: var(--dot-size);
  height: var(--dot-size);
  border-radius: 50%;
  background: var(--success);
  box-shadow: 0 0 0 2px var(--panel);
  pointer-events: none;
}
</style>
