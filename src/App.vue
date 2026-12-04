<template>
  <div id="app">
    <!-- 第一次跳转（含登录检查、没登录时转到介绍页）完成前不画，免得先闪一下图标栏 -->
    <template v-if="ready">
      <router-view v-if="route.meta.layout === 'bare'" />
      <AppLayout v-else />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import { useTheme } from "@/composables/useTheme";
import AppLayout from "@/layouts/AppLayout.vue";

const route = useRoute();
const ready = ref(false);
void useRouter()
  .isReady()
  .finally(() => {
    ready.value = true;
  });
useTheme();
</script>
