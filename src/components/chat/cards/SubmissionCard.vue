<template>
  <strong class="card-title" :title="card.questionTitle || card.title">{{
    card.questionTitle || card.title
  }}</strong>
  <div class="card-meta">
    <span :class="['verdict', accepted ? 'passed' : 'failed']">{{
      card.judgeText || "未知结果"
    }}</span>
    <span>{{ language }}</span>
    <span v-if="card.time != null" class="num">{{ card.time }} ms</span>
    <span v-if="card.memory != null" class="num">{{
      formatJudgeMemory(card.memory)
    }}</span>
  </div>
  <div class="card-foot">
    <span v-if="card.authorName">{{ card.authorName }} 的提交</span>
    <span v-if="card.beatPercent != null" class="num passed"
      >超过 {{ formatBeatPercent(card.beatPercent) }}</span
    >
  </div>
</template>

<script setup lang="ts">
import { computed, defineProps, onMounted, PropType, ref } from "vue";

import { ChatCard } from "@/services/chatCards";
import {
  formatBeatPercent,
  formatJudgeMemory,
} from "@/services/questionSubmit";
import {
  getLanguageShortText,
  getSupportedLanguageOptions,
  LanguageOption,
} from "@/services/questionStarterCode";

/** 提交：分享时的结果、语言、用时、内存，通过的带「超过 x%」 */
const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
});

const options = ref<LanguageOption[]>([]);
onMounted(async () => {
  try {
    options.value = await getSupportedLanguageOptions();
  } catch {
    // 语言名取不到就显示标识
  }
});

const accepted = computed(() => props.card.judgeResult === "accepted");
const language = computed(() =>
  getLanguageShortText(props.card.language, options.value)
);
</script>
