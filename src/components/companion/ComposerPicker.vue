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

    <div v-if="open" class="picker-popover">
      <p class="popover-title">{{ heading }}</p>
      <ul class="option-list" role="listbox" :aria-label="listLabel">
        <li v-for="option in options" :key="option.value">
          <button
            type="button"
            role="option"
            :aria-selected="option.value === value"
            :class="['option', { current: option.value === value }]"
            @click="choose(option.value)"
          >
            <span class="option-name">{{ option.title }}</span>
            <span class="option-note">{{ option.description }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineEmits, defineProps, PropType, ref } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { useDismissable } from "@/composables/useDismissable";

export interface ComposerPickerOption {
  value: string;
  title: string;
  description: string;
}

/** 输入框下面的小下拉：思考强度、模型 */
const props = defineProps({
  options: {
    type: Array as PropType<ComposerPickerOption[]>,
    required: true,
  },
  value: { type: String, required: true },
  /** 按钮上的字 */
  label: { type: String, required: true },
  /** 弹出框的标题 */
  heading: { type: String, required: true },
  /** 选项列表给读屏的名字 */
  listLabel: { type: String, required: true },
  /** 鼠标停在按钮上时的说明 */
  tip: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "change", value: string): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const open = ref(false);
useDismissable(rootRef, open);

const choose = (value: string) => {
  open.value = false;
  if (value !== props.value) emit("change", value);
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
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-float);
}

.popover-title {
  margin: 0 2px 8px;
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
