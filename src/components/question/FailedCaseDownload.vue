<template>
  <button
    v-if="visible"
    class="case-download"
    type="button"
    :disabled="busy"
    @click="download"
  >
    <AppIcon :name="busy ? 'spinner' : 'download'" :size="14" />
    下载完整用例
  </button>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, defineProps, ref } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { ApiId } from "@/services/apiId";
import { downloadBlob, makeZipBytes } from "@/services/judgeCaseFiles";
import {
  fetchSubmissionCase,
  submissionCaseFiles,
} from "@/services/questionSubmit";
import { JudgeInfo } from "../../../generated";

const props = defineProps<{
  submissionId?: ApiId;
  judgeInfo?: JudgeInfo;
}>();

/** 判题信息里用例只显示了开头时才给下载 */
const visible = computed(
  () =>
    props.submissionId != null &&
    props.judgeInfo?.caseId != null &&
    !!props.judgeInfo.caseTruncated
);

const busy = ref(false);

const download = async () => {
  if (busy.value || props.submissionId == null) return;
  busy.value = true;
  try {
    const failedCase = await fetchSubmissionCase(props.submissionId);
    const { number, files } = submissionCaseFiles(failedCase);
    downloadBlob(
      new Blob([makeZipBytes(files)], { type: "application/zip" }),
      `用例${number}.zip`
    );
    if (failedCase.changed) {
      message.warning("这个用例在你提交之后改过，下载的是现在的版本");
    }
  } catch (error) {
    message.error(error instanceof Error ? error.message : "下载用例失败");
  } finally {
    busy.value = false;
  }
};
</script>

<style scoped>
.case-download {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-pill);
  background: var(--panel);
  color: var(--ink);
  font-size: 12.5px;
  cursor: pointer;
}

.case-download:hover:not(:disabled) {
  background: var(--fill);
}

.case-download:disabled {
  cursor: default;
  opacity: 0.6;
}
</style>
