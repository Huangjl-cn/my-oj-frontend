<template>
  <header class="section-head">
    <div>
      <h2>标程</h2>
      <p class="form-hint">生成和校验预期输出用，不公开</p>
    </div>
    <UiSelect
      :model-value="cases.standard.language"
      :options="languageSelectOptions"
      placeholder="选语言"
      aria-label="标程语言"
      size="sm"
      @update:model-value="changeLanguage"
    />
  </header>

  <div class="standard-editor">
    <CodeEditor
      :value="cases.standard.code"
      :language="cases.standard.language || 'python'"
      :handle-change="changeCode"
    />
  </div>

  <div class="standard-actions">
    <button
      class="btn sm primary"
      type="button"
      :disabled="!ready || cases.run.active"
      @click="cases.generateEmpty()"
    >
      <AppIcon
        :name="
          cases.run.active && cases.run.mode === 'generate' ? 'spinner' : 'play'
        "
        :size="15"
      />
      生成预期输出
    </button>
    <button
      class="btn sm"
      type="button"
      :disabled="!ready || cases.run.active"
      @click="confirmGenerateAll = true"
    >
      全部重新生成
    </button>
    <button
      class="btn sm"
      type="button"
      :disabled="!ready || cases.run.active"
      @click="cases.verifyAll()"
    >
      <AppIcon
        :name="
          cases.run.active && cases.run.mode === 'verify' ? 'spinner' : 'check'
        "
        :size="15"
      />
      校验
    </button>
    <div v-if="cases.run.active" class="progress" aria-live="polite">
      <span :class="['track', { waiting: cases.run.starting }]">
        <span
          class="bar"
          :style="{
            width: cases.run.starting
              ? undefined
              : `${(cases.run.finished / Math.max(cases.run.total, 1)) * 100}%`,
          }"
        ></span>
      </span>
      <span v-if="cases.run.starting">{{ startingText }}</span>
      <span v-else class="num">
        {{ cases.run.finished }}/{{ cases.run.total }}
      </span>
    </div>
    <span v-else-if="cases.lastRun" class="last-run">{{ cases.lastRun }}</span>
  </div>

  <ConfirmDialog
    v-model:visible="confirmGenerateAll"
    title="全部重新生成？"
    message="已有的预期输出会被覆盖"
    confirm-text="重新生成"
    tone="danger"
    @confirm="generateAll"
  />
</template>

<script setup lang="ts">
import { computed, defineProps, ref } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import CodeEditor from "@/components/editor/CodeEditor.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiSelect from "@/components/ui/UiSelect.vue";
import { JudgeCases } from "@/composables/useJudgeCases";
import { formatSize } from "@/services/judgeCaseText";
import { LanguageOption } from "@/services/questionStarterCode";

const props = defineProps<{
  cases: JudgeCases;
  languages: LanguageOption[];
}>();

const languageSelectOptions = computed(() =>
  props.languages.map(({ value, text }) => ({ value, label: text }))
);

/** 提交阶段：要上传的用例大时说明在传多少 */
const startingText = computed(() =>
  props.cases.run.uploadBytes > 100 * 1024
    ? `提交用例 ${formatSize(props.cases.run.uploadBytes)}…`
    : "提交中…"
);

const ready = computed(
  () => !!props.cases.standard.language && !!props.cases.standard.code.trim()
);

const changeLanguage = (language: string) => {
  props.cases.setStandard(language, props.cases.standard.code);
  props.cases.touchStandard();
};

const changeCode = (code: string) => {
  if (code === props.cases.standard.code) return;
  props.cases.setStandard(props.cases.standard.language, code);
  props.cases.touchStandard();
};

const confirmGenerateAll = ref(false);
const generateAll = () => {
  confirmGenerateAll.value = false;
  void props.cases.generateAll();
};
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

.form-hint {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 13.5px;
}

.standard-editor {
  height: 280px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.standard-editor :deep(#code-editor) {
  width: 100% !important;
  height: 280px !important;
}

.standard-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.progress {
  display: flex;
  flex: 1 1 200px;
  align-items: center;
  gap: 10px;
  min-width: 180px;
  color: var(--muted);
  font-size: 13px;
}

.track {
  flex: 1;
  height: 6px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--fill-strong);
}

.bar {
  display: block;
  height: 100%;
  border-radius: var(--radius-pill);
  background: var(--primary);
  transition: width var(--motion-standard);
}

/* 提交阶段不知道要多久：一小段来回滑 */
.track.waiting .bar {
  width: 30%;
  animation: waiting 1.1s var(--ease-in-out) infinite alternate;
}

@keyframes waiting {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(233%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .track.waiting .bar {
    animation: none;
  }
}

.last-run {
  color: var(--muted);
  font-size: 13px;
}
</style>
