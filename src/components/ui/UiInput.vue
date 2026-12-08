<template>
  <label :class="['ui-input', { 'has-icon': icon, disabled }]">
    <AppIcon v-if="icon" :name="icon" :size="16" class="ui-input-icon" />
    <input
      ref="inputRef"
      :value="modelValue"
      :type="shownType"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :inputmode="inputmode"
      :aria-label="ariaLabel || placeholder"
      @input="onInput"
      @keydown.enter="emit('enter')"
    />
    <button
      v-if="clearable && modelValue && !disabled && !readonly"
      class="ui-input-clear"
      type="button"
      aria-label="清空"
      @click="clear"
    >
      <AppIcon name="close" :size="13" />
    </button>
    <button
      v-if="type === 'password' && !disabled"
      class="ui-input-reveal"
      type="button"
      :aria-label="revealed ? '隐藏密码' : '显示密码'"
      :aria-pressed="revealed"
      @click="revealed = !revealed"
    >
      <AppIcon :name="revealed ? 'eye-off' : 'eye'" :size="15" />
    </button>
  </label>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineExpose,
  defineProps,
  PropType,
  ref,
} from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { AppIconName } from "@/components/ui/icons";

const props = defineProps({
  modelValue: { type: [String, Number], default: "" },
  placeholder: { type: String, default: "" },
  type: { type: String, default: "text" },
  icon: { type: String as PropType<AppIconName>, default: undefined },
  clearable: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
  autocomplete: { type: String, default: undefined },
  maxlength: { type: Number, default: undefined },
  ariaLabel: { type: String, default: undefined },
  /** 手机键盘：numeric 弹数字键盘（验证码） */
  inputmode: {
    type: String as PropType<"text" | "numeric" | "email">,
    default: undefined,
  },
});

const emit = defineEmits<{
  (event: "update:modelValue", value: string): void;
  (event: "enter"): void;
}>();

const inputRef = ref<HTMLInputElement | null>(null);

/** 密码框右边的眼睛：显示出来看看有没有输错（所以设密码时不用输两遍） */
const revealed = ref(false);

const shownType = computed(() =>
  props.type === "password" && revealed.value ? "text" : props.type
);

const onInput = (event: Event) =>
  emit("update:modelValue", (event.target as HTMLInputElement).value);

const clear = () => {
  emit("update:modelValue", "");
  inputRef.value?.focus();
};

defineExpose({ focus: () => inputRef.value?.focus() });
</script>

<style scoped>
.ui-input {
  height: 40px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 8px 0 14px;
  border-radius: var(--radius-md);
  background: var(--fill);
  color: var(--muted);
  cursor: text;
  transition: box-shadow var(--motion-fast) ease,
    background-color var(--motion-fast) ease;
}

.ui-input:focus-within {
  background: var(--panel);
  box-shadow: 0 0 0 1px var(--line-strong), var(--focus-ring);
}

.ui-input.disabled {
  cursor: default;
  opacity: 0.6;
}

.ui-input input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  /* 外框已经用 :focus-within 显示了焦点，里面的输入框不再画一圈（base.css 给所有 input 的 :focus-visible 加了阴影） */
  box-shadow: none;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 14px;
}

.ui-input input::placeholder {
  color: var(--faint);
}

.ui-input input[readonly] {
  color: var(--muted);
}

.ui-input input[type="number"] {
  font-variant-numeric: tabular-nums;
}

.ui-input-clear,
.ui-input-reveal {
  width: 24px;
  height: 24px;
  display: grid;
  place-items: center;
  flex: none;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}

.ui-input-clear:hover,
.ui-input-reveal:hover {
  background: var(--fill-strong);
  color: var(--ink);
}
</style>
