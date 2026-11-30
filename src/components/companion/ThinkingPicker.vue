<template>
  <div ref="rootRef" class="thinking-picker">
    <button
      class="thinking-chip"
      type="button"
      :title="`思考强度：${current.title}（${current.description}）`"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="open = !open"
    >
      <span>{{ chipLabel }}</span>
      <AppIcon name="chevron-down" :size="12" class="chevron" />
    </button>

    <div v-if="open" class="thinking-popover">
      <p class="popover-title">{{ name }}想多深</p>
      <ul class="option-list" role="listbox" aria-label="思考强度">
        <li v-for="option in THINKING_OPTIONS" :key="option.value">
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
import { computed, defineEmits, defineProps, PropType, ref } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { useDismissable } from "@/composables/useDismissable";
import {
  DEFAULT_THINKING,
  THINKING_OPTIONS,
  ThinkingEffort,
} from "@/services/companion";

/** 输入框下面的思考强度：聊天、提示、压缩上下文都按它思考 */
const props = defineProps({
  value: {
    type: String as PropType<ThinkingEffort>,
    default: DEFAULT_THINKING,
  },
  name: { type: String, default: "鸭鸭" },
});

const emit = defineEmits<{
  (event: "change", value: ThinkingEffort): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const open = ref(false);
useDismissable(rootRef, open);

const current = computed(
  () =>
    THINKING_OPTIONS.find((option) => option.value === props.value) ??
    THINKING_OPTIONS[1]
);

const chipLabel = computed(() =>
  props.value === "none" ? current.value.title : `思考·${current.value.title}`
);

const choose = (value: ThinkingEffort) => {
  open.value = false;
  if (value !== props.value) emit("change", value);
};
</script>

<style scoped>
.thinking-picker {
  position: relative;
}

.thinking-chip {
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

.thinking-chip:hover,
.thinking-chip[aria-expanded="true"] {
  color: var(--ink);
  border-color: var(--primary);
}

.thinking-chip:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.chevron {
  color: var(--muted);
}

.thinking-popover {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  z-index: 20;
  width: 200px;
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
