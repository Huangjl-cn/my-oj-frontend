<template>
  <strong class="card-title" :title="card.title"
    >{{ card.title }} 的题解</strong
  >
  <div class="card-foot">
    <AppIcon name="eye-off" :size="13" />
    不剧透，点开再看
  </div>
</template>

<script setup lang="ts">
import { defineProps, PropType } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { ChatCard } from "@/services/chatCards";

/** 题解：卡片上不显示内容，点开先确认 */
defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
});
</script>
