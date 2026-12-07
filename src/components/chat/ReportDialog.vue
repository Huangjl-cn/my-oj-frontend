<template>
  <ConfirmDialog
    :visible="target !== null"
    title="举报"
    :message="messageText"
    icon="flag"
    tone="danger"
    confirm-text="举报"
    :confirm-disabled="!reason || sending"
    @update:visible="(value) => !value && closeReport()"
    @confirm="submit"
  >
    <div class="report-form">
      <div class="reasons" role="radiogroup" aria-label="原因">
        <button
          v-for="item in REPORT_REASONS"
          :key="item.value"
          :class="['reason', { on: reason === item.value }]"
          type="button"
          role="radio"
          :aria-checked="reason === item.value"
          @click="reason = item.value"
        >
          {{ item.label }}
        </button>
      </div>
      <textarea
        v-model="detail"
        class="detail"
        rows="3"
        :maxlength="REPORT_DETAIL_MAX"
        placeholder="补充说明（选填）"
        aria-label="补充说明"
      ></textarea>
      <label class="block">
        <input v-model="block" type="checkbox" />
        同时拉黑对方
      </label>
    </div>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, ref, watch } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import { useReport } from "@/composables/useReport";
import {
  REPORT_DETAIL_MAX,
  REPORT_REASONS,
  ReportReason,
  submitReport,
} from "@/services/report";

/** 举报对话框：全站一个，openReport 打开（聊天里的消息、用户卡片、主页） */
const { target, closeReport } = useReport();

const reason = ref<ReportReason | "">("");
const detail = ref("");
const block = ref(false);
const sending = ref(false);

watch(target, () => {
  reason.value = "";
  detail.value = "";
  block.value = false;
});

const messageText = computed(() => {
  const value = target.value;
  if (!value) return "";
  return value.kind === "message"
    ? `举报${value.name}的这条消息`
    : `举报${value.name}的昵称、头像或简介`;
});

const submit = async () => {
  const value = target.value;
  if (!value || !reason.value) return;
  sending.value = true;
  try {
    await submitReport(value, reason.value, detail.value, block.value);
    message.success("已举报");
    closeReport();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "举报失败");
  } finally {
    sending.value = false;
  }
};
</script>

<style scoped>
.report-form {
  display: grid;
  gap: 12px;
}

.reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reason {
  padding: 6px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: var(--panel);
  color: var(--body);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background var(--motion-fast) ease,
    border-color var(--motion-fast) ease;
}

.reason:hover {
  background: var(--fill);
}

.reason.on {
  border-color: var(--danger);
  background: color-mix(in srgb, var(--danger) 8%, var(--panel));
  color: var(--danger);
}

.detail {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--panel);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
  resize: vertical;
}

.detail:focus-visible {
  outline: none;
  border-color: var(--line-strong);
  box-shadow: var(--focus-ring);
}

.block {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--body);
  font-size: 13px;
  cursor: pointer;
}
</style>
