<template>
  <Teleport to="body">
    <Transition name="scrim">
      <div v-if="item" class="drawer-scrim" @click="emit('close')"></div>
    </Transition>
    <Transition name="drawer">
      <aside
        v-if="item"
        class="case-drawer"
        role="dialog"
        :aria-label="`用例 ${index + 1}`"
      >
        <header class="drawer-head">
          <h2 class="num">用例 {{ index + 1 }}</h2>
          <span class="source"
            >输入：{{ SOURCE_LABELS[item.inputSource] }}</span
          >
          <button
            class="icon-btn"
            type="button"
            aria-label="关闭"
            @click="emit('close')"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>

        <div class="drawer-body">
          <p v-if="item.loading" class="loading">加载中…</p>
          <template v-else>
            <div v-if="item.fileError" class="notice error">
              {{ item.fileError }}
            </div>
            <div v-if="runErrorText" class="notice error">
              {{ runErrorText }}
            </div>
            <div v-if="mismatch" class="notice error">
              <span>和标程不一致，标程输出：</span>
              <pre>{{ clip(item.verify?.stdOut ?? "", 400) }}</pre>
              <button
                class="btn sm"
                type="button"
                @click="cases.useStandardOutput(item)"
              >
                用标程的结果
              </button>
            </div>

            <div
              v-for="(parameter, valueIndex) in parameters"
              :key="parameter.key"
              class="field"
            >
              <div class="field-head">
                <span class="name">{{
                  parameter.name || `参数 ${valueIndex + 1}`
                }}</span>
                <span class="type">{{ typeText(parameter.type) }}</span>
                <span class="actions">
                  <button
                    class="link-btn"
                    type="button"
                    @click="pickFile(`in${valueIndex}`)"
                  >
                    从文件导入
                  </button>
                  <button
                    v-if="(item.values[valueIndex] ?? '').trim()"
                    class="link-btn"
                    type="button"
                    @click="downloadValue(`in${valueIndex}`)"
                  >
                    下载
                  </button>
                </span>
              </div>
              <div
                v-if="isCollapsed(`in${valueIndex}`, item.values[valueIndex])"
                class="bigcard"
              >
                <strong>{{ item.checks[valueIndex]?.message }}</strong>
                <code
                  >{{ (item.values[valueIndex] ?? "").slice(0, 160) }}…</code
                >
                <button
                  class="btn sm"
                  type="button"
                  @click="expand(`in${valueIndex}`)"
                >
                  在文本框里编辑
                </button>
              </div>
              <template v-else>
                <textarea
                  :ref="(el) => autoResize(el)"
                  :value="item.values[valueIndex] ?? ''"
                  :class="{
                    invalid: item.checks[valueIndex]?.state === 'error',
                  }"
                  :placeholder="placeholderFor(parameter.type)"
                  spellcheck="false"
                  rows="1"
                  @input="onValueInput(valueIndex, $event)"
                ></textarea>
                <span
                  :class="['field-msg', item.checks[valueIndex]?.state]"
                  aria-live="polite"
                >
                  {{ messageOf(item.checks[valueIndex]) }}
                </span>
              </template>
            </div>

            <div class="divider"></div>

            <div class="field">
              <div class="field-head">
                <span class="name">预期输出</span>
                <span class="type">{{ typeText(outputType) }}</span>
                <span
                  v-if="item.outputSource && item.expected.trim()"
                  class="source"
                >
                  {{ SOURCE_LABELS[item.outputSource] }}
                </span>
                <span class="actions">
                  <button
                    class="link-btn"
                    type="button"
                    :disabled="cases.run.active"
                    @click="generateOne"
                  >
                    用标程生成
                  </button>
                  <button
                    class="link-btn"
                    type="button"
                    @click="pickFile('out')"
                  >
                    从文件导入
                  </button>
                  <button
                    v-if="item.expected.trim()"
                    class="link-btn"
                    type="button"
                    @click="downloadValue('out')"
                  >
                    下载
                  </button>
                </span>
              </div>
              <div v-if="isCollapsed('out', item.expected)" class="bigcard">
                <strong>{{ item.expectedCheck.message }}</strong>
                <code>{{ item.expected.slice(0, 160) }}…</code>
                <button class="btn sm" type="button" @click="expand('out')">
                  在文本框里编辑
                </button>
              </div>
              <template v-else>
                <textarea
                  :ref="(el) => autoResize(el)"
                  :value="item.expected"
                  :class="{ invalid: item.expectedCheck.state === 'error' }"
                  :placeholder="placeholderFor(outputType)"
                  spellcheck="false"
                  rows="1"
                  @input="onExpectedInput"
                ></textarea>
                <span
                  :class="['field-msg', item.expectedCheck.state]"
                  aria-live="polite"
                >
                  {{ messageOf(item.expectedCheck) }}
                </span>
              </template>
            </div>
          </template>
        </div>

        <footer class="drawer-foot">
          <button
            class="btn sm"
            type="button"
            :disabled="index <= 0"
            @click="emit('navigate', -1)"
          >
            上一个
          </button>
          <button
            class="btn sm"
            type="button"
            :disabled="index >= cases.items.length - 1"
            @click="emit('navigate', 1)"
          >
            下一个
          </button>
          <span class="spacer"></span>
          <button
            class="icon-btn"
            type="button"
            data-tip="下载这个用例"
            aria-label="下载这个用例"
            :disabled="cases.busy.downloading"
            @click="cases.downloadCase(item, title)"
          >
            <AppIcon
              :name="cases.busy.downloading ? 'spinner' : 'download'"
              :size="17"
            />
          </button>
          <button
            class="icon-btn danger"
            type="button"
            data-tip="删除"
            aria-label="删除"
            :disabled="cases.run.active"
            @click="remove"
          >
            <AppIcon name="trash" :size="17" />
          </button>
        </footer>
        <input ref="fileInput" type="file" hidden @change="onFilePicked" />
      </aside>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import {
  ComponentPublicInstance,
  computed,
  defineEmits,
  defineProps,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";

import { removeJudgeCaseWithUndo } from "@/components/question/judgeCaseUndo";
import AppIcon from "@/components/ui/AppIcon.vue";
import {
  isBigText,
  JudgeCaseItem,
  JudgeCases,
  SOURCE_LABELS,
} from "@/composables/useJudgeCases";
import { downloadBlob } from "@/services/judgeCaseFiles";
import { placeholderFor, ValueCheck } from "@/services/judgeCaseText";
import {
  getJudgeTypeOption,
  JudgeParameterDraft,
  JudgeTypeOption,
} from "@/services/questionJudgeCase";

const props = defineProps<{
  cases: JudgeCases;
  item?: JudgeCaseItem;
  parameters: JudgeParameterDraft[];
  outputType: string;
  types: JudgeTypeOption[];
  title: string;
}>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "navigate", offset: number): void;
}>();

const index = computed(() =>
  props.item ? props.cases.items.indexOf(props.item) : -1
);

const typeText = (type: string) =>
  getJudgeTypeOption(type, props.types)?.text ?? type;

const clip = (text: string, max: number) =>
  text.length > max ? text.slice(0, max) + "…" : text;

const messageOf = (check?: ValueCheck) => {
  if (!check) return "";
  if (check.state === "ok") return `✓ ${check.message}`;
  if (check.state === "empty") return "还没填";
  return `✕ ${check.message}`;
};

const runErrorText = computed(() => {
  const status = props.item ? props.cases.statusOf(props.item) : undefined;
  return status?.level === "error" && status.text.startsWith("标程")
    ? status.text
    : "";
});

const mismatch = computed(() => {
  const status = props.item ? props.cases.statusOf(props.item) : undefined;
  return status?.text === "与标程不一致" && props.item?.verify?.stdOut != null;
});

/** 已经展开到文本框里的大内容 */
const expanded = ref(new Set<string>());

// 打开没加载全文的大用例时先取全文
watch(
  () => props.item,
  (item) => {
    expanded.value = new Set();
    if (item && !(item.inputLoaded && item.outputLoaded)) {
      void props.cases.ensureLoaded(item);
    }
  },
  { immediate: true }
);

// ===== 大内容先显示摘要 =====

const isCollapsed = (field: string, text: string | undefined) =>
  isBigText(text ?? "") && !expanded.value.has(field);
const expand = (field: string) => {
  expanded.value = new Set([...expanded.value, field]);
};

// ===== 输入：打字时停一会儿再检查 =====

const autoResize = (el: Element | ComponentPublicInstance | null) => {
  if (!(el instanceof HTMLTextAreaElement)) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight + 2, 260)}px`;
};

let checkTimer: ReturnType<typeof setTimeout> | undefined;
const scheduleCheck = (item: JudgeCaseItem) => {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => props.cases.recheck(item), 220);
};

const onValueInput = (valueIndex: number, event: Event) => {
  const target = event.target as HTMLTextAreaElement;
  if (!props.item) return;
  props.cases.setValue(props.item, valueIndex, target.value);
  autoResize(target);
  scheduleCheck(props.item);
};

const onExpectedInput = (event: Event) => {
  const target = event.target as HTMLTextAreaElement;
  if (!props.item) return;
  props.cases.setExpected(props.item, target.value);
  autoResize(target);
  scheduleCheck(props.item);
};

// ===== 文件 =====

const fileInput = ref<HTMLInputElement>();
let pickingField = "";

const pickFile = (field: string) => {
  pickingField = field;
  fileInput.value?.click();
};

const onFilePicked = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  const item = props.item;
  if (!file || !item) return;
  const text = (await file.text()).trim();
  if (pickingField === "out") {
    props.cases.setExpected(item, text, "upload");
  } else {
    props.cases.setValue(item, Number(pickingField.slice(2)), text);
  }
  props.cases.recheck(item);
  message.success(`已从 ${file.name} 导入`);
};

const downloadValue = (field: string) => {
  const item = props.item;
  if (!item) return;
  const isOutput = field === "out";
  const valueIndex = Number(field.slice(2));
  const text = isOutput ? item.expected : item.values[valueIndex] ?? "";
  const name = isOutput
    ? "预期输出"
    : props.parameters[valueIndex]?.name || `参数${valueIndex + 1}`;
  downloadBlob(
    new Blob([text + "\n"], { type: "text/plain" }),
    `用例${index.value + 1}-${name}.txt`
  );
};

// ===== 操作 =====

const generateOne = () => {
  const item = props.item;
  if (!item) return;
  if (!props.cases.inputValid(item)) {
    message.warning("先把输入改对");
    return;
  }
  void props.cases.runStandard("generate", [item]);
};

const remove = () => {
  const item = props.item;
  if (!item) return;
  emit("close");
  removeJudgeCaseWithUndo(props.cases, item);
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key !== "Escape" || !props.item) return;
  // 上面还有对话框时先关对话框
  if (document.querySelector(".confirm-dialog-backdrop")) {
    return;
  }
  emit("close");
};

onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeydown);
  clearTimeout(checkTimer);
});
</script>

<style scoped>
.drawer-scrim {
  position: fixed;
  inset: 0;
  z-index: 1500;
  background: rgba(9, 9, 11, 0.32);
}

.case-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 1501;
  width: min(600px, 100vw);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
  border-radius: var(--radius-lg) 0 0 var(--radius-lg);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

/* 窄屏时抽屉占满整个宽度，没有左边可圆 */
@media (max-width: 600px) {
  .case-drawer {
    border-radius: 0;
  }
}

.drawer-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px 14px 20px;
  border-bottom: 1px solid var(--line);
}

.drawer-head h2 {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
  font-weight: 700;
}

.drawer-head .icon-btn {
  margin-left: auto;
}

.drawer-body {
  display: grid;
  align-content: start;
  gap: 18px;
  padding: 16px 20px 24px;
  overflow-y: auto;
}

.loading {
  margin: 0;
  color: var(--muted);
  font-size: 13.5px;
}

.drawer-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px 12px 20px;
  border-top: 1px solid var(--line);
}

.spacer {
  flex: 1;
}

.icon-btn.danger:hover {
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  color: var(--danger);
}

.notice {
  display: grid;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  font-size: 13px;
}

.notice.error {
  background: color-mix(in srgb, var(--danger) 9%, transparent);
  color: var(--danger);
}

.notice pre {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 12.5px;
  white-space: pre-wrap;
  word-break: break-all;
}

.notice .btn {
  justify-self: start;
}

.field {
  display: grid;
  gap: 6px;
}

.field-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
}

.name {
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 13.5px;
  font-weight: 700;
}

.type,
.source {
  padding: 0 8px;
  border-radius: var(--radius-pill);
  background: var(--fill-strong);
  color: var(--muted);
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}

.actions {
  margin-left: auto;
  display: flex;
  gap: 2px;
}

.link-btn {
  height: 28px;
  padding: 0 8px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--muted);
  font-size: 12.5px;
  cursor: pointer;
}

.link-btn:hover:not(:disabled) {
  background: var(--fill);
  color: var(--ink);
}

.link-btn:disabled {
  cursor: default;
  opacity: 0.5;
}

textarea {
  width: 100%;
  min-height: 42px;
  max-height: 260px;
  padding: 9px 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-md);
  background: var(--panel);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.55;
  resize: vertical;
  word-break: break-all;
}

textarea:focus-visible {
  outline: none;
  border-color: var(--ink);
  box-shadow: var(--focus-ring);
}

textarea.invalid {
  border-color: var(--danger);
}

.field-msg {
  min-height: 18px;
  font-size: 12.5px;
  overflow-wrap: anywhere;
}

.field-msg.ok {
  color: var(--success);
}

.field-msg.error {
  color: var(--danger);
}

.field-msg.empty {
  color: var(--faint);
}

.bigcard {
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--fill);
}

.bigcard strong {
  color: var(--ink);
  font-size: 13.5px;
  font-weight: 600;
}

.bigcard code {
  overflow: hidden;
  color: var(--muted);
  font-family: var(--font-mono);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bigcard .btn {
  justify-self: start;
}

.divider {
  height: 1px;
  background: var(--line);
}

.drawer-enter-active,
.drawer-leave-active {
  transition: transform var(--motion-layout) var(--ease-drawer);
}

.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(102%);
}

.scrim-enter-active,
.scrim-leave-active {
  transition: opacity var(--motion-standard);
}

.scrim-enter-from,
.scrim-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .drawer-enter-active,
  .drawer-leave-active {
    transition: none;
  }
}
</style>
