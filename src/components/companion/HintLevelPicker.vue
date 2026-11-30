<template>
  <div ref="rootRef" class="level-picker">
    <button
      class="level-chip"
      type="button"
      :disabled="!steps.length"
      :title="chipTitle"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="open = !open"
    >
      <span class="level-name">{{ chipLabel }}</span>
      <AppIcon name="chevron-down" :size="12" class="chevron" />
    </button>

    <div v-if="open" class="level-popover">
      <p class="popover-title">{{ name }}帮到哪一步</p>
      <p v-if="direct" class="popover-note">已开「有问必答」，不限档位</p>
      <p v-else-if="seenAnswer" class="popover-note">
        看过答案了，之后按选的档位来
      </p>
      <ul class="level-list" role="listbox" aria-label="提示档位">
        <li v-for="step in adjustableSteps" :key="step.level">
          <button
            type="button"
            role="option"
            :aria-selected="step.level === level"
            :class="['level-option', { current: step.level === level }]"
            :disabled="direct || disabled"
            @click="choose(step.level)"
          >
            <span class="option-head">
              <span class="level-name">{{ step.title }}</span>
              <span class="level-meter" aria-hidden="true">
                <i
                  v-for="n in maxLevel"
                  :key="n"
                  :class="{ on: n <= step.level }"
                />
              </span>
            </span>
            <span class="option-line">{{ step.description }}</span>
            <span v-if="step.codeScope" class="option-line">
              改代码：{{ step.codeScope }}
            </span>
          </button>
        </li>
      </ul>
      <button
        v-if="solutionStep"
        class="solution-btn"
        type="button"
        :disabled="disabled"
        :title="solutionStep.description"
        @click="askSolution"
      >
        {{ solutionStep.title }}
        <span>{{ solutionStep.description }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppIcon from "@/components/ui/AppIcon.vue";
import { computed, defineEmits, defineProps, PropType, ref } from "vue";

import { useDismissable } from "@/composables/useDismissable";
import { HintStep } from "@/services/companion";

/**
 * 提示档位：各档下标即档位，最后一档是看答案（单独一个按钮，先确认），前面的由用户调。
 */
const props = defineProps({
  steps: { type: Array as PropType<HintStep[]>, default: () => [] },
  level: { type: Number, default: 0 },
  /** 有问必答：不分档位 */
  direct: { type: Boolean, default: false },
  /** 有请求在进行，或者没配 Key */
  disabled: { type: Boolean, default: false },
  name: { type: String, default: "鸭鸭" },
});

const emit = defineEmits<{
  (event: "change", level: number): void;
  (event: "solution"): void;
}>();

const rootRef = ref<HTMLElement | null>(null);
const open = ref(false);
useDismissable(rootRef, open);

const solutionStep = computed(() =>
  props.steps.length > 1 ? props.steps[props.steps.length - 1] : undefined
);
const adjustableSteps = computed(() =>
  solutionStep.value ? props.steps.slice(0, -1) : props.steps
);
/** 用户能调到的最高档：刻度格数 */
const maxLevel = computed(() => Math.max(adjustableSteps.value.length - 1, 1));
const seenAnswer = computed(
  () => !!solutionStep.value && props.level >= solutionStep.value.level
);
const currentStep = computed(() =>
  props.steps.find((step) => step.level === props.level)
);

const chipLabel = computed(() => {
  if (props.direct) return "不设限";
  if (seenAnswer.value) return "已看答案";
  return currentStep.value?.title ?? "提示档位";
});

const chipTitle = computed(() =>
  props.direct
    ? "有问必答：不限档位"
    : `${currentStep.value?.description ?? "提示档位"}（点击调整）`
);

const choose = (level: number) => {
  open.value = false;
  if (level !== props.level) emit("change", level);
};

const askSolution = () => {
  open.value = false;
  emit("solution");
};
</script>

<style scoped>
.level-picker {
  position: relative;
}

.level-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px;
  white-space: nowrap;
  color: var(--body);
  background: var(--surface-soft);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-pill);
  font-family: var(--font-body);
  font-size: 12px;
  cursor: pointer;
}

.level-chip:hover:not(:disabled),
.level-chip[aria-expanded="true"] {
  color: var(--ink);
  border-color: var(--primary);
}

.level-chip:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.level-chip:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.chevron {
  color: var(--muted);
  font-size: 11px;
}

.level-popover {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 0;
  z-index: 20;
  width: 280px;
  padding: 10px;
  background: var(--canvas);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-lg);
}

.popover-title {
  margin: 0 2px 8px;
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
}

.popover-note {
  margin: 0 2px 8px;
  padding: 6px 8px;
  color: var(--body);
  background: var(--primary-light);
  border-radius: var(--radius-sm);
  font-size: 11.5px;
  line-height: 1.6;
}

.level-list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.level-option {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 7px 9px 8px;
  color: var(--body);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  font-family: var(--font-body);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.level-option:hover:not(:disabled),
.level-option:focus-visible {
  outline: none;
  background: var(--surface-soft);
}

.level-option.current {
  color: var(--ink);
  background: var(--primary-light);
  border-color: var(--line-strong);
}

.level-option:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.option-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.option-head .level-name {
  flex: 1;
  font-weight: 600;
}

.option-line {
  color: var(--muted);
  font-size: 11.5px;
  line-height: 1.5;
}

.level-meter {
  display: inline-flex;
  gap: 2px;
}

.level-meter i {
  width: 4px;
  height: 10px;
  background: var(--hairline);
  border-radius: 1px;
}

.level-meter i.on {
  background: var(--primary);
}

.solution-btn {
  display: flex;
  margin-top: 8px;
  align-items: baseline;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  color: var(--body);
  background: transparent;
  border: 1px dashed var(--hairline);
  border-radius: var(--radius-sm);
  font-family: var(--font-body);
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.solution-btn span {
  overflow: hidden;
  color: var(--muted);
  font-weight: 400;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.solution-btn:hover:not(:disabled) {
  color: var(--primary);
  border-color: var(--primary);
}

.solution-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
