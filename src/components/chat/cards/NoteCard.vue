<template>
  <strong class="card-title" :title="card.title">{{ card.title }}</strong>
  <p v-if="card.excerpt" class="card-excerpt">{{ card.excerpt }}</p>
  <div class="card-foot">
    <span v-if="card.questionTitle" class="clip">{{ card.questionTitle }}</span>
    <span v-if="card.authorName">{{ card.authorName }}</span>
  </div>
</template>

<script setup lang="ts">
import { defineProps, PropType } from "vue";

import { ChatCard } from "@/services/chatCards";

/** 笔记：标题、开头一段（能打开时才有）、挂的题和作者 */
defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
});
</script>
