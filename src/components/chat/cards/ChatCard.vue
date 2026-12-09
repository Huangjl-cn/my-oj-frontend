<template>
  <component
    :is="clickable ? 'button' : 'div'"
    :class="['chat-card', `type-${card.type}`, { gone: !card.available }]"
    :type="clickable ? 'button' : undefined"
    @click="clickable && emit('open', card)"
  >
    <span class="card-kind">
      <AppIcon :name="meta.icon" :size="14" />
      {{ meta.label }}
      <span v-if="!card.available" class="gone-tag">已失效</span>
    </span>
    <span class="card-body">
      <template v-if="!card.available">
        <strong class="card-title" :title="card.title">{{
          card.title || meta.label
        }}</strong>
        <span class="card-foot">{{ goneText }}</span>
      </template>
      <component
        :is="body"
        v-else
        :card="card"
        :from-me="fromMe"
        :sender-name="senderName"
      />
    </span>
  </component>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { computed, defineEmits, defineProps, PropType } from "vue";

import ListCard from "@/components/chat/cards/ListCard.vue";
import NoteCard from "@/components/chat/cards/NoteCard.vue";
import QuestionCard from "@/components/chat/cards/QuestionCard.vue";
import SolutionCard from "@/components/chat/cards/SolutionCard.vue";
import StatsCard from "@/components/chat/cards/StatsCard.vue";
import SubmissionCard from "@/components/chat/cards/SubmissionCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { CARD_META, CardType, ChatCard } from "@/services/chatCards";

/**
 * 聊天里的一张卡片：上面一行是类型，下面按类型画（每种一个组件，加新类型只加组件和这里的一行）；
 * 失效的只剩分享时的标题
 */
const BODIES: Record<CardType, Component> = {
  question: QuestionCard,
  solution: SolutionCard,
  submission: SubmissionCard,
  note: NoteCard,
  list: ListCard,
  stats: StatsCard,
};

const props = defineProps({
  card: { type: Object as PropType<ChatCard>, required: true },
  fromMe: { type: Boolean, default: false },
  senderName: { type: String, default: "对方" },
});

const emit = defineEmits<{
  (event: "open", card: ChatCard): void;
}>();

const meta = computed(() => CARD_META[props.card.type]);
const body = computed(() => BODIES[props.card.type]);

/** 战绩点开去对方主页的「和我比」；很早的战绩卡片不知道是谁的，不能点 */
const clickable = computed(
  () =>
    props.card.available &&
    (props.card.type !== "stats" || !!props.card.authorId)
);

const goneText = computed(() =>
  props.card.type === "note" || props.card.type === "list"
    ? "已删除或不再分享"
    : "已删除或下架"
);
</script>

<style scoped>
.chat-card {
  width: min(300px, 100%);
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--panel);
  color: var(--body);
  font: inherit;
  text-align: left;
}

button.chat-card {
  cursor: pointer;
  transition: border-color var(--motion-fast) ease,
    box-shadow var(--motion-fast) ease;
}

button.chat-card:hover {
  border-color: var(--line-strong);
  box-shadow: var(--shadow-panel);
}

.card-kind {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--faint);
  font-size: 12px;
}

.gone-tag {
  margin-left: auto;
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--muted);
}

.card-body {
  min-width: 0;
  display: grid;
  gap: 6px;
}

.card-body :deep(.card-title) {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 14.5px;
  font-weight: 650;
  line-height: 1.4;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.chat-card.gone .card-body :deep(.card-title) {
  color: var(--muted);
}

.card-body :deep(.card-meta),
.card-body :deep(.card-foot) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  min-width: 0;
  color: var(--muted);
  font-size: 12.5px;
}

.card-body :deep(.card-foot) {
  color: var(--faint);
}

.card-body :deep(.card-excerpt) {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  line-height: 1.6;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-body :deep(.clip) {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.card-body :deep(.passed) {
  color: var(--success);
}

.card-body :deep(.failed) {
  color: var(--danger);
}

.card-body :deep(.verdict) {
  font-weight: 600;
}
</style>
