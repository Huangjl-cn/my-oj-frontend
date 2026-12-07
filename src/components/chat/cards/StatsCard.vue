<template>
  <strong class="card-title">{{ card.authorName || "Ta" }} 的做题战绩</strong>
  <div class="numbers">
    <div>
      <b class="num">{{ card.solved }}</b>
      <span>通过题数</span>
    </div>
    <div>
      <b class="num">{{ card.streak }}</b>
      <span>连续天数</span>
    </div>
    <div>
      <b class="num">{{ card.weekSolved }}</b>
      <span>7 天新过</span>
    </div>
  </div>
  <div class="week" :aria-label="`最近 7 天提交 ${card.weekSubmits} 次`">
    <span
      v-for="(height, index) in bars"
      :key="index"
      :style="{ height: `${Math.max(8, height * 100)}%` }"
      :class="{ empty: height === 0 }"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, defineProps, PropType } from "vue";

import { ChatCard, weekBars } from "@/services/chatCards";

/** 战绩：分享那一刻的数字，像一张截图 */
const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
});

const bars = computed(() => weekBars(props.card.weekDays));
</script>

<style scoped>
.numbers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.numbers div {
  display: grid;
  gap: 2px;
}

.numbers b {
  color: var(--ink);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
}

.numbers span {
  color: var(--faint);
  font-size: 11.5px;
}

.week {
  height: 28px;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  align-items: end;
  gap: 4px;
}

.week span {
  border-radius: 3px;
  background: var(--ink);
}

.week span.empty {
  background: var(--fill-strong);
}
</style>
