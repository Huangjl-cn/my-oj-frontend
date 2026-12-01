<template>
  <div ref="rootRef" class="composer-picker">
    <button
      class="picker-chip"
      type="button"
      :title="tip"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="open = !open"
    >
      <span>{{ label }}</span>
      <AppIcon name="chevron-down" :size="12" class="chevron" />
    </button>

    <div
      v-if="open"
      ref="popoverRef"
      class="picker-popover"
      :style="{ '--picker-shift': `${shift}px` }"
    >
      <section v-for="group in groups" :key="group.key" class="picker-group">
        <p class="popover-title">{{ group.heading }}</p>
        <ul class="option-list" role="listbox" :aria-label="group.heading">
          <li v-for="option in group.options" :key="option.value">
            <button
              type="button"
              role="option"
              :aria-selected="option.value === group.value"
              :class="['option', { current: option.value === group.value }]"
              @click="choose(group, option.value)"
            >
              <span class="option-name">{{ option.title }}</span>
              <span class="option-note">{{ option.description }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineEmits, defineProps, nextTick, PropType, ref, watch } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { useDismissable } from "@/composables/useDismissable";

export interface ComposerPickerOption {
  value: string;
  title: string;
  description: string;
}

/** 弹出框里的一组选项，比如「模型」「思考强度」 */
export interface ComposerPickerGroup {
  key: string;
  heading: string;
  value: string;
  options: ComposerPickerOption[];
}

/** 弹出框离面板边缘至少留这么多 */
const EDGE_GAP = 8;

/** 输入框下面的小下拉：一个按钮，点开是一组或几组选项（模型、思考强度） */
defineProps({
  groups: {
    type: Array as PropType<ComposerPickerGroup[]>,
    required: true,
  },
  /** 按钮上的字 */
  label: { type: String, required: true },
  /** 鼠标停在按钮上时的说明 */
  tip: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "change", key: string, value: string): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const popoverRef = ref<HTMLElement | null>(null);
const open = ref(false);
/** 弹出框左右挪多少，才不会被面板裁掉 */
const shift = ref(0);
useDismissable(rootRef, open);

/** 最近一个会裁掉内容的祖先（面板），没有就是窗口 */
const clipBounds = (element: HTMLElement) => {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (getComputedStyle(node).overflowX !== "visible") {
      const { left, right } = node.getBoundingClientRect();
      return { left, right };
    }
  }
  return { left: 0, right: window.innerWidth };
};

watch(open, async (isOpen) => {
  shift.value = 0;
  if (!isOpen) return;
  await nextTick();
  const popover = popoverRef.value;
  if (!popover) return;
  const bounds = clipBounds(popover);
  const { left, right } = popover.getBoundingClientRect();
  let offset = 0;
  if (right > bounds.right - EDGE_GAP) offset = bounds.right - EDGE_GAP - right;
  if (left + offset < bounds.left + EDGE_GAP) {
    offset = bounds.left + EDGE_GAP - left;
  }
  shift.value = Math.round(offset);
});

const choose = (group: ComposerPickerGroup, value: string) => {
  open.value = false;
  if (value !== group.value) emit("change", group.key, value);
};
</script>

<style scoped>
.composer-picker {
  position: relative;
}

.picker-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px;
  color: var(--body);
  background: var(--fill);
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}

.picker-chip:hover,
.picker-chip[aria-expanded="true"] {
  color: var(--ink);
  border-color: var(--primary);
}

.picker-chip:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.chevron {
  color: var(--muted);
}

.picker-popover {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  z-index: 20;
  width: max-content;
  min-width: 200px;
  max-width: 280px;
  padding: 10px;
  transform: translateX(var(--picker-shift, 0px));
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-float);
}

.picker-group + .picker-group {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--line);
}

.popover-title {
  margin: 0 2px 6px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
}

.option-list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.option {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  color: var(--body);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.option:hover,
.option:focus-visible {
  outline: none;
  background: var(--fill);
}

.option.current {
  color: var(--ink);
  background: var(--primary-soft);
  border-color: var(--line-strong);
}

.option-name {
  font-weight: 600;
}

.option-note {
  color: var(--muted);
  font-size: 11.5px;
}
</style>
