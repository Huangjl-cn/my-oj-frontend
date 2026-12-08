<template>
  <ConfirmDialog
    :visible="visible"
    :title="current ? '换邮箱' : '绑定邮箱'"
    message="忘记密码时，验证码发到这个邮箱"
    icon="mail"
    :confirm-text="saving ? '保存中' : '保存'"
    :confirm-disabled="saving"
    @update:visible="emit('update:visible', $event)"
    @confirm="save"
  >
    <div class="bind-form">
      <label class="field">
        <span class="field-label">新邮箱</span>
        <UiInput
          v-model="email"
          icon="mail"
          type="email"
          placeholder="你的邮箱"
          autocomplete="email"
        />
      </label>
      <div class="field">
        <span class="field-label">验证码</span>
        <div class="code-row">
          <UiInput
            v-model="code"
            icon="check"
            inputmode="numeric"
            :maxlength="6"
            placeholder="邮箱里的 6 位数字"
            autocomplete="one-time-code"
            aria-label="验证码"
          />
          <CodeButton ref="codeButton" :send="sendCode" />
        </div>
      </div>
      <label class="field">
        <span class="field-label">现在的密码</span>
        <UiInput
          v-model="password"
          icon="lock"
          type="password"
          placeholder="确认是你本人"
          autocomplete="current-password"
        />
      </label>
    </div>
  </ConfirmDialog>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { defineEmits, defineProps, ref, watch } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import UiInput from "@/components/ui/UiInput.vue";
import CodeButton from "@/components/user/CodeButton.vue";
import { bindEmail, isEmail, sendEmailCode } from "@/services/account";

/**
 * 个人中心绑定 / 更换邮箱：新邮箱收验证码，再输一次现在的密码
 */
const props = defineProps<{
  visible: boolean;
  /** 现在绑的邮箱（没绑为空） */
  current?: string;
}>();

const emit = defineEmits<{
  (event: "update:visible", visible: boolean): void;
  (event: "done", email: string): void;
}>();

const email = ref("");
const code = ref("");
const password = ref("");
const saving = ref(false);
const codeButton = ref<InstanceType<typeof CodeButton> | null>(null);

watch(
  () => props.visible,
  (visible) => {
    if (!visible) return;
    email.value = "";
    code.value = "";
    password.value = "";
    codeButton.value?.reset();
  }
);

// 换了邮箱：之前的验证码对不上了，可以马上重发
watch(email, () => codeButton.value?.reset());

const sendCode = async () => {
  if (!isEmail(email.value)) {
    message.warning("先填一个有效的邮箱");
    return false;
  }
  const res = await sendEmailCode("bind", email.value);
  if (res.code !== 0) {
    message.error(res.message || "验证码没发出去");
    return false;
  }
  message.success("验证码已发到新邮箱");
  return true;
};

const save = async () => {
  if (saving.value) return;
  if (!isEmail(email.value)) {
    message.warning("先填一个有效的邮箱");
    return;
  }
  if (!/^\d{6}$/.test(code.value.trim())) {
    message.warning("请填邮箱里的 6 位验证码");
    return;
  }
  if (!password.value) {
    message.warning("请输入现在的密码");
    return;
  }
  saving.value = true;
  try {
    const res = await bindEmail(email.value, code.value, password.value);
    if (res.code !== 0) {
      message.error(res.message || "没保存成功");
      return;
    }
    message.success("邮箱已绑定");
    emit("done", email.value.trim().toLowerCase());
    emit("update:visible", false);
  } catch {
    message.error("没保存成功");
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped>
.bind-form {
  display: grid;
  gap: 14px;
}

.code-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}
</style>
