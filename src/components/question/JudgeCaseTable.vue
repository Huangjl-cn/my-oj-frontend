<template>
  <header class="section-head">
    <div>
      <h2>
        测试用例
        <span class="count num">{{ cases.summary.total }}</span>
      </h2>
      <p class="form-hint">
        一行一个参数，值写成 JSON
        <template v-if="cases.summary.total">
          · {{ formatSize(cases.summary.size) }}
        </template>
      </p>
    </div>
    <div class="toolbar">
      <UiSegmented
        v-model="filter"
        :options="filterOptions"
        label="显示哪些用例"
      />
      <button class="btn sm" type="button" @click="add">
        <AppIcon name="plus" :size="15" />
        新增
      </button>
      <button
        class="btn sm"
        type="button"
        :disabled="cases.run.active || reading"
        @click="fileInput?.click()"
      >
        <AppIcon :name="reading ? 'spinner' : 'upload'" :size="15" />
        上传
      </button>
      <button
        class="icon-btn"
        type="button"
        data-tip="全部下载"
        aria-label="全部下载"
        :disabled="!cases.summary.total || cases.busy.downloading"
        @click="cases.downloadAll(title)"
      >
        <AppIcon
          :name="cases.busy.downloading ? 'spinner' : 'download'"
          :size="17"
        />
      </button>
      <input
        ref="fileInput"
        type="file"
        multiple
        accept=".zip,.in,.out,.ans"
        hidden
        @change="onFilesPicked"
      />
    </div>
  </header>

  <div
    :class="['dropzone', { over: dragging }]"
    @dragenter.prevent="dragging = true"
    @dragover.prevent="dragging = true"
    @dragleave.prevent="dragging = false"
    @drop.prevent="onDrop"
  >
    {{ reading ? "读取中…" : "拖入 zip 或 .in / .out 文件" }}
  </div>

  <div v-if="visibleItems.length" class="case-table" role="table">
    <div class="case-row head" role="row">
      <span>#</span>
      <span>输入</span>
      <span>预期输出</span>
      <span>来源</span>
      <span>状态</span>
      <span></span>
    </div>
    <div
      v-for="item in visibleItems"
      :key="item.key"
      :ref="(el) => setRowRef(item.key, el)"
      :class="[
        'case-row',
        { selected: item.key === selectedKey, flash: item.key === flashKey },
      ]"
      role="row"
      tabindex="0"
      @click="emit('open', item)"
      @keydown.enter="emit('open', item)"
    >
      <span class="index num">{{ cases.items.indexOf(item) + 1 }}</span>
      <span class="preview">
        <template v-if="item.inputLoaded">
          <span
            v-for="(parameter, index) in parameters"
            :key="parameter.key"
            class="kv"
          >
            <span class="k">{{ parameter.name || `参数 ${index + 1}` }}</span>
            <code v-if="(item.values[index] ?? '').trim()">
              {{ previewText(item.values[index]) }}
            </code>
            <span v-else class="faint">空</span>
            <span v-if="(item.checks[index]?.size ?? 0) > 4096" class="meta">
              {{ item.checks[index].count }} ·
              {{ formatSize(item.checks[index].size) }}
            </span>
          </span>
        </template>
        <span v-else class="kv">
          <code>{{ previewText(item.inputPreview) }}</code>
          <span class="meta">{{ formatSize(item.inputBytes) }}</span>
        </span>
      </span>
      <span class="preview">
        <span v-if="!item.outputLoaded" class="kv">
          <code>{{ previewText(item.outputPreview) }}</code>
          <span class="meta">{{ formatSize(item.outputBytes) }}</span>
        </span>
        <span v-else-if="item.expected.trim()" class="kv">
          <code>{{ previewText(item.expected) }}</code>
          <span v-if="item.expectedCheck.size > 4096" class="meta">
            {{ formatSize(item.expectedCheck.size) }}
          </span>
        </span>
        <span v-else class="pending">待生成</span>
        <span
          v-if="item.outputSource && item.expected.trim()"
          :class="['source', { std: item.outputSource === 'standard' }]"
        >
          {{ SOURCE_LABELS[item.outputSource] }}
        </span>
      </span>
      <span>
        <span class="source">{{ SOURCE_LABELS[item.inputSource] }}</span>
      </span>
      <JudgeCaseStatus :status="cases.statusOf(item)" />
      <span class="row-actions">
        <button
          class="icon-btn"
          type="button"
          data-tip="复制一份"
          aria-label="复制"
          :disabled="cases.run.active || cases.busy.copying"
          @click.stop="copy(item)"
        >
          <AppIcon name="copy" :size="15" />
        </button>
        <button
          class="icon-btn danger"
          type="button"
          data-tip="删除"
          aria-label="删除"
          :disabled="cases.run.active"
          @click.stop="remove(item)"
        >
          <AppIcon name="trash" :size="15" />
        </button>
      </span>
    </div>
  </div>
  <p v-else class="empty-hint">
    {{ cases.summary.total ? "没有有问题的用例" : "还没有用例" }}
  </p>

  <ConfirmDialog
    v-model:visible="importDialog.visible"
    :title="`导入 ${importDialog.pairs.length} 个用例`"
    :message="importDialog.message"
    confirm-text="导入"
    icon="upload"
    @confirm="confirmImport"
  >
    <UiSegmented
      v-if="cases.summary.total"
      v-model="importDialog.mode"
      :options="importModes"
      label="导入方式"
    />
    <ul v-if="importDialog.skipped.length" class="skipped">
      <li v-for="line in importDialog.skipped.slice(0, 6)" :key="line">
        {{ line }}
      </li>
      <li v-if="importDialog.skipped.length > 6">
        还有 {{ importDialog.skipped.length - 6 }} 个
      </li>
    </ul>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import {
  ComponentPublicInstance,
  computed,
  defineEmits,
  defineExpose,
  defineProps,
  nextTick,
  reactive,
  ref,
} from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import JudgeCaseStatus from "@/components/question/JudgeCaseStatus.vue";
import { removeJudgeCaseWithUndo } from "@/components/question/judgeCaseUndo";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import {
  JudgeCaseItem,
  JudgeCases,
  SOURCE_LABELS,
} from "@/composables/useJudgeCases";
import {
  CaseFilePair,
  pairCaseFiles,
  readCaseFiles,
} from "@/services/judgeCaseFiles";
import { formatSize, previewText } from "@/services/judgeCaseText";
import { JudgeParameterDraft } from "@/services/questionJudgeCase";

const props = defineProps<{
  cases: JudgeCases;
  parameters: JudgeParameterDraft[];
  /** 题目标题，下载的文件名用 */
  title: string;
  /** 抽屉里正在编辑的用例 */
  selectedKey?: string;
}>();

const emit = defineEmits<{
  (event: "open", item: JudgeCaseItem): void;
}>();

const filter = ref("all");
const filterOptions = computed(() => {
  const problems = props.cases.summary.pending + props.cases.summary.bad;
  return [
    { value: "all", label: "全部" },
    { value: "problem", label: problems ? `有问题 ${problems}` : "有问题" },
  ];
});

const visibleItems = computed(() =>
  filter.value === "all"
    ? props.cases.items
    : props.cases.items.filter((item) =>
        props.cases.isProblem(props.cases.statusOf(item))
      )
);

// ===== 新增、复制、删除 =====

const add = () => {
  filter.value = "all";
  emit("open", props.cases.addCase());
};

const copy = async (item: JudgeCaseItem) => {
  const created = await props.cases.copyCase(item);
  if (created)
    message.success(`已复制为用例 ${props.cases.items.indexOf(created) + 1}`);
};

const remove = (item: JudgeCaseItem) =>
  removeJudgeCaseWithUndo(props.cases, item);

// ===== 上传 =====

const fileInput = ref<HTMLInputElement>();
const dragging = ref(false);
const importModes = [
  { value: "append", label: "加到后面" },
  { value: "replace", label: "替换现有的" },
];
const importDialog = reactive({
  visible: false,
  pairs: [] as CaseFilePair[],
  skipped: [] as string[],
  message: "",
  mode: "append",
});

/** 正在读文件（解压 zip） */
const reading = ref(false);

const handleFiles = async (files: FileList | null | undefined) => {
  if (!files?.length || props.cases.run.active || reading.value) return;
  reading.value = true;
  let read: Awaited<ReturnType<typeof readCaseFiles>>["files"];
  try {
    const result = await readCaseFiles(Array.from(files));
    result.errors.forEach((error) => message.error(error));
    read = result.files;
  } finally {
    reading.value = false;
  }
  if (!read.length) return;
  const { pairs, skipped } = pairCaseFiles(read);
  if (!pairs.length) {
    message.warning(
      skipped.length ? `没有 .in 文件：${skipped[0]}` : "没有 .in 文件"
    );
    return;
  }
  const withOutput = pairs.filter((pair) => pair.output).length;
  importDialog.pairs = pairs;
  importDialog.skipped = skipped;
  importDialog.message =
    withOutput === pairs.length
      ? "都带预期输出"
      : `${withOutput} 个带预期输出，${pairs.length - withOutput} 个待生成`;
  importDialog.mode = "append";
  importDialog.visible = true;
};

const onFilesPicked = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  await handleFiles(input.files);
  input.value = "";
};

const onDrop = (event: DragEvent) => {
  dragging.value = false;
  void handleFiles(event.dataTransfer?.files);
};

const confirmImport = () => {
  // 导入几 MB 时页面会忙一下，这期间多点的一次不再导入一遍
  if (!importDialog.visible) return;
  const count = props.cases.importPairs(
    importDialog.pairs,
    importDialog.mode === "replace" ? "replace" : "append"
  );
  importDialog.visible = false;
  filter.value = "all";
  message.success(`导入了 ${count} 个用例`);
};

// ===== 保存前指出有问题的用例 =====

const rowRefs = new Map<string, HTMLElement>();
const setRowRef = (
  key: string,
  el: Element | ComponentPublicInstance | null
) => {
  if (el instanceof HTMLElement) rowRefs.set(key, el);
  else rowRefs.delete(key);
};
const flashKey = ref("");

const flash = async (item: JudgeCaseItem) => {
  filter.value = "all";
  flashKey.value = "";
  await nextTick();
  flashKey.value = item.key;
  rowRefs
    .get(item.key)
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => {
    if (flashKey.value === item.key) flashKey.value = "";
  }, 1300);
};

defineExpose({ flash });
</script>

<style scoped>
.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.section-head h2 {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
  font-weight: 700;
}

.section-head h2 .count {
  margin-left: 6px;
  color: var(--faint);
  font-size: 14px;
  font-weight: 500;
}

.form-hint {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 13.5px;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.dropzone {
  margin-bottom: 8px;
  padding: 10px;
  border: 1.5px dashed var(--line-strong);
  border-radius: var(--radius-md);
  color: var(--faint);
  font-size: 13px;
  text-align: center;
  transition: background var(--motion-fast), border-color var(--motion-fast),
    color var(--motion-fast);
}

.dropzone.over {
  border-color: var(--ink);
  background: var(--fill);
  color: var(--ink);
}

.case-table {
  display: grid;
  overflow-x: auto;
}

.case-row {
  display: grid;
  grid-template-columns:
    36px minmax(220px, 1.4fr) minmax(160px, 1fr) 56px minmax(150px, 0.9fr)
    76px;
  align-items: start;
  gap: 12px;
  min-width: 780px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--line);
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition: background var(--motion-fast);
}

.case-row:hover,
.case-row:focus-visible {
  outline: none;
  background: var(--fill);
}

.case-row.selected {
  background: var(--primary-soft);
}

.case-row.flash {
  animation: flash 1.2s var(--ease-out);
}

@keyframes flash {
  0%,
  40% {
    background: color-mix(in srgb, var(--danger) 12%, transparent);
  }
  100% {
    background: transparent;
  }
}

.case-row.head {
  padding-top: 0;
  color: var(--faint);
  font-size: 12.5px;
  font-weight: 600;
  cursor: default;
}

.case-row.head:hover {
  background: transparent;
}

.index {
  color: var(--faint);
  font-size: 13px;
  line-height: 22px;
}

.preview {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.kv {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  line-height: 22px;
}

.kv .k {
  flex: none;
  color: var(--faint);
  font-family: var(--font-mono);
  font-size: 12.5px;
}

.kv code {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.kv .meta {
  flex: none;
  color: var(--faint);
  font-size: 12px;
  white-space: nowrap;
}

.faint {
  color: var(--faint);
  font-size: 12.5px;
}

.pending {
  color: var(--warning);
  font-size: 13px;
  line-height: 22px;
}

.source {
  justify-self: start;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--fill-strong);
  color: var(--muted);
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}

.source.std {
  background: color-mix(in srgb, var(--info) 12%, transparent);
  color: var(--info);
}

.row-actions .icon-btn {
  width: 30px;
  height: 30px;
}

.empty-hint {
  margin: 0;
  padding: 14px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-md);
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

.skipped {
  margin: 10px 0 0;
  padding-left: 18px;
  color: var(--muted);
  font-size: 12.5px;
}
</style>
