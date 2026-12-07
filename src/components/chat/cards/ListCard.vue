<template>
  <strong class="card-title" :title="card.title">{{ card.title }}</strong>
  <div class="card-meta">
    <span>{{
      card.listType === "official" ? "官方题单" : card.authorName
    }}</span>
    <span class="num">{{ card.questionCount }} 题</span>
  </div>
  <div class="progress" aria-hidden="true">
    <span :style="{ width: `${percent}%` }" />
  </div>
  <div class="card-foot num">
    你通过 {{ card.solvedCount }} / {{ card.questionCount }}
  </div>
</template>

<script setup lang="ts">
import { computed, defineProps, PropType } from "vue";

import { ChatCard } from "@/services/chatCards";

/** 题单：作者、题数、看的人的进度 */
const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
});

const percent = computed(() =>
  props.card.questionCount
    ? Math.round((props.card.solvedCount / props.card.questionCount) * 100)
    : 0
);
</script>

<style scoped>
.progress {
  height: 4px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--fill-strong);
}

.progress span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--success);
}
</style>
