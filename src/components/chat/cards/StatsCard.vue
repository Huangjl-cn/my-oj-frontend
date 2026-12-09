<template>
  <template v-if="calendar">
    <div class="head">
      <strong class="card-title">{{ card.authorName || "Ta" }}</strong>
      <span v-if="dateText" class="date">{{ dateText }}</span>
    </div>
    <div class="solved">
      <b class="num">{{ card.solved }}</b>
      <span>题</span>
    </div>
    <div
      v-if="segments.length"
      class="levels"
      role="img"
      :aria-label="levelsLabel"
    >
      <span
        v-for="segment in segments"
        :key="segment.key"
        :class="segment.key"
        :style="{ flexGrow: segment.count }"
      />
    </div>
    <div
      class="calendar"
      role="img"
      :aria-label="`最近 12 周提交 ${calendarTotal} 次`"
    >
      <template v-for="(column, week) in calendar" :key="week">
        <span
          v-for="(cell, day) in column"
          :key="`${week}-${day}`"
          :class="['cell', `l${cell.level}`, { future: cell.future }]"
          :style="{ gridColumn: week + 1, gridRow: day + 1 }"
        />
      </template>
    </div>
  </template>

  <!-- 2026-12 之前分享的卡片：只有三个数字和最近 7 天 -->
  <template v-else>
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
</template>

<script setup lang="ts">
import { computed, defineProps, PropType } from "vue";

import { ChatCard, weekBars } from "@/services/chatCards";
import { cardCalendar, difficultySegments } from "@/services/poster";
import { DIFFICULTY_LABELS } from "@/utils/difficulty";

/** 战绩：分享那一刻的数字，像一张截图。通过数、按难度的一条、最近 12 周的日历，字越少越好 */
const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
});

const calendar = computed(() =>
  props.card.calendarDays.length && props.card.statsDate
    ? cardCalendar(props.card.calendarDays, props.card.statsDate)
    : null
);

const calendarTotal = computed(() =>
  props.card.calendarDays.reduce((sum, value) => sum + value, 0)
);

const segments = computed(() =>
  props.card.solvedByDifficulty
    ? difficultySegments(props.card.solvedByDifficulty)
    : []
);

const levelsLabel = computed(() =>
  segments.value
    .map((segment) => `${DIFFICULTY_LABELS[segment.key]} ${segment.count}`)
    .join("，")
);

/** 12月9日 */
const dateText = computed(() => {
  const [, month, day] = props.card.statsDate.split("-").map(Number);
  return month && day ? `${month}月${day}日` : "";
});

const bars = computed(() => weekBars(props.card.weekDays));
</script>

<style scoped>
.head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.date {
  flex: none;
  margin-left: auto;
  color: var(--faint);
  font-size: 12px;
}

.solved {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.solved b {
  color: var(--ink);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.1;
}

.solved span {
  color: var(--muted);
  font-size: 12.5px;
}

.levels {
  height: 6px;
  display: flex;
  gap: 2px;
  overflow: hidden;
  border-radius: var(--radius-pill);
}

.levels span {
  flex-basis: 0;
  min-width: 4px;
}

.levels .easy {
  background: var(--easy);
}

.levels .medium {
  background: var(--medium);
}

.levels .hard {
  background: var(--hard);
}

/* 12 周 × 7 天；卡片在气泡里会缩到内容的宽度，日历给一个宽度把它撑开 */
.calendar {
  width: 228px;
  max-width: 100%;
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  grid-template-rows: repeat(7, auto);
  gap: 3px;
  margin-top: 2px;
}

.cell {
  aspect-ratio: 1;
  border-radius: 2px;
}

.cell.future {
  visibility: hidden;
}

/* 颜色同学习统计页的日历 */
.l0 {
  background: var(--fill-strong);
}

.l1 {
  background: color-mix(in srgb, var(--ink) 22%, var(--fill-strong));
}

.l2 {
  background: color-mix(in srgb, var(--ink) 45%, var(--fill-strong));
}

.l3 {
  background: color-mix(in srgb, var(--ink) 70%, var(--fill-strong));
}

.l4 {
  background: var(--ink);
}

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
