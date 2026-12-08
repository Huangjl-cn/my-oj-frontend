<template>
  <button
    class="btn code-btn"
    type="button"
    :disabled="disabled || busy || left > 0"
    @click="run"
  >
    <AppIcon v-if="busy" name="spinner" :size="15" />
    {{ label }}
  </button>
</template>

<script setup lang="ts">
import { computed, defineExpose, defineProps, onBeforeUnmount, ref } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { CODE_COOLDOWN_SECONDS } from "@/services/account";

/**
 * 「发送验证码」：点了先过人机校验再发（send 里做，发成功返回 true），之后倒数 60 秒才能重发
 */
const props = defineProps<{
  send: () => Promise<boolean>;
  disabled?: boolean;
}>();

const busy = ref(false);
const left = ref(0);
const sentOnce = ref(false);
let timer = 0;

const label = computed(() => {
  if (busy.value) return "发送中";
  if (left.value > 0) return `${left.value} 秒后重发`;
  return sentOnce.value ? "重新发送" : "发送验证码";
});

const tick = () => {
  left.value -= 1;
  if (left.value <= 0) window.clearInterval(timer);
};

const run = async () => {
  if (busy.value || left.value > 0) return;
  busy.value = true;
  try {
    if (await props.send()) {
      sentOnce.value = true;
      left.value = CODE_COOLDOWN_SECONDS;
      window.clearInterval(timer);
      timer = window.setInterval(tick, 1000);
    }
  } finally {
    busy.value = false;
  }
};

/** 换了邮箱、关了对话框：可以马上再发 */
const reset = () => {
  window.clearInterval(timer);
  left.value = 0;
  sentOnce.value = false;
};

defineExpose({ reset });

onBeforeUnmount(() => window.clearInterval(timer));
</script>

<style scoped>
.code-btn {
  justify-content: center;
  min-width: 112px;
  font-variant-numeric: tabular-nums;
}
</style>
