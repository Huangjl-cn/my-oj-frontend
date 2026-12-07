<template>
  <strong class="card-title" :title="card.title">{{ card.title }}</strong>
  <div class="card-meta">
    <DifficultyLabel v-if="difficulty" :difficulty="difficulty" />
    <span v-if="rate" class="num">通过率 {{ rate }}</span>
  </div>
  <div :class="['card-foot', { passed: card.viewerStatus === 'passed' }]">
    {{ questionStatusLine(card, fromMe, senderName) }}
  </div>
</template>

<script setup lang="ts">
import { computed, defineProps, PropType } from "vue";

import DifficultyLabel from "@/components/problem/DifficultyLabel.vue";
import {
  acceptanceText,
  ChatCard,
  questionStatusLine,
} from "@/services/chatCards";
import { getDifficulty } from "@/utils/difficulty";

/** 题目：难度、通过率、两个人各自的做题状态 */
const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
  fromMe: { type: Boolean, default: false },
  senderName: { type: String, default: "对方" },
});

const difficulty = computed(() => getDifficulty(props.card.tags));
const rate = computed(() => acceptanceText(props.card));
</script>
