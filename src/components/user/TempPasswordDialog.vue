<template>
  <ConfirmDialog
    :visible="visible"
    :title="title"
    message="只显示这一次，转告本人登录后自己改"
    icon="key"
    confirm-text="复制"
    cancel-text="关闭"
    @update:visible="emit('update:visible', $event)"
    @confirm="copy"
  >
    <code class="temp-password num">{{ password }}</code>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { defineEmits, defineProps } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import { copyText } from "@/utils/copyText";

/**
 * 管理员新建用户、重置密码后显示临时密码（后端只在那次返回里给）
 */
const props = defineProps<{
  visible: boolean;
  title: string;
  password: string;
}>();

const emit = defineEmits<{
  (event: "update:visible", visible: boolean): void;
}>();

const copy = async () => {
  if (await copyText(props.password)) {
    message.success("已复制");
    emit("update:visible", false);
  } else {
    message.error("没复制上，手动选中复制吧");
  }
};
</script>

<style scoped>
.temp-password {
  display: block;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: var(--fill);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-align: center;
  user-select: all;
}
</style>
