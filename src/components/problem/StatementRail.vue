<template>
  <aside class="panel statement-rail" aria-label="题目（已收起）">
    <div class="rail-head">
      <button
        class="icon-btn"
        type="button"
        data-tip="展开题目"
        aria-label="展开题目"
        @click="emit('expand')"
      >
        <AppIcon name="panel-left-open" :size="18" />
      </button>
    </div>

    <button
      class="rail-title"
      type="button"
      :title="title"
      :aria-label="`展开题目：${title}`"
      @click="emit('expand')"
    >
      {{ title }}
    </button>

    <div class="rail-tabs" role="group" aria-label="展开到">
      <button
        v-for="item in items"
        :key="item.key"
        :class="['icon-btn', { on: item.key === current }]"
        type="button"
        :data-tip="item.label"
        :aria-label="`展开到${item.label}`"
        @click="emit('expand', item.key)"
      >
        <AppIcon :name="item.icon" :size="17" />
        <span v-if="item.count" class="count num">{{ item.count }}</span>
      </button>
    </div>

    <span class="gap" />

    <div class="rail-nav">
      <button
        class="icon-btn"
        type="button"
        data-tip="上一题"
        aria-label="上一题"
        :disabled="!canPrev"
        @click="emit('prev')"
      >
        <AppIcon name="chevron-left" :size="18" />
      </button>
      <button
        class="icon-btn"
        type="button"
        data-tip="下一题"
        aria-label="下一题"
        :disabled="!canNext"
        @click="emit('next')"
      >
        <AppIcon name="chevron-right" :size="18" />
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, defineEmits, defineProps } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import type { AppIconName } from "@/components/ui/icons";

/**
 * 做题页题面收起后的竖条：展开、竖排的题名、直接展开到某个标签、上一题 / 下一题
 */
type RailTab = "question" | "solution" | "mine" | "notes";

const props = defineProps({
  title: { type: String, default: "" },
  /** 收起前看的是哪个标签（提交详情也算「我的提交」） */
  current: { type: String, default: "question" },
  /** 打开着几条提交详情 */
  detailCount: { type: Number, default: 0 },
  showNotes: { type: Boolean, default: false },
  canPrev: { type: Boolean, default: false },
  canNext: { type: Boolean, default: false },
});

const emit = defineEmits<{
  (event: "expand", tab?: RailTab): void;
  (event: "prev"): void;
  (event: "next"): void;
}>();

const items = computed(() => {
  const list: {
    key: RailTab;
    label: string;
    icon: AppIconName;
    count?: number;
  }[] = [
    { key: "question", label: "题目", icon: "align-left" },
    { key: "solution", label: "题解", icon: "bulb" },
    {
      key: "mine",
      label: "我的提交",
      icon: "list-checks",
      count: props.detailCount,
    },
  ];
  if (props.showNotes) {
    list.push({ key: "notes", label: "笔记", icon: "notebook" });
  }
  return list;
});
</script>

<style scoped>
.statement-rail {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
}

/* 和其他面板的顶栏一样高（版式线），按钮在里面居中 */
.rail-head {
  flex: none;
  width: 100%;
  height: var(--bar-height);
  display: grid;
  place-items: center;
  border-bottom: 1px solid var(--line);
}

.rail-title {
  flex: 0 1 auto;
  min-height: 0;
  max-height: 45%;
  margin: 14px 0 10px;
  padding: 6px 0;
  overflow: hidden;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  white-space: nowrap;
  text-overflow: ellipsis;
  writing-mode: vertical-rl;
  cursor: pointer;
}

.rail-title:hover {
  background: var(--fill);
}

.rail-tabs,
.rail-nav {
  display: grid;
  gap: 4px;
  padding: 6px 0;
}

.rail-tabs {
  border-top: 1px solid var(--line);
}

.rail-tabs .icon-btn {
  position: relative;
}

/* 收起前看的那个标签：浅底，不用按下去的黑色（只是提示，不是开关） */
.rail-tabs .icon-btn.on {
  background: var(--fill-strong);
  color: var(--ink);
}

.count {
  position: absolute;
  top: 1px;
  right: 1px;
  min-width: 15px;
  height: 15px;
  padding: 0 3px;
  border-radius: var(--radius-pill);
  background: var(--fill-strong);
  color: var(--ink);
  font-size: 10px;
  font-weight: 600;
  line-height: 15px;
  text-align: center;
}

.gap {
  flex: 1;
}

.rail-nav {
  margin-bottom: 4px;
}
</style>
