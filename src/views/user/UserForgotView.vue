<template>
  <AuthShell
    title="找回密码"
    subtitle="验证码发到账号绑定的邮箱"
    mood="thinking"
  >
    <form class="auth-form" @submit.prevent="handleSubmit">
      <div class="auth-field">
        <span>账号或邮箱</span>
        <div class="auth-row">
          <UiInput
            v-model="form.account"
            icon="user"
            placeholder="注册时的账号或邮箱"
            autocomplete="username"
            aria-label="账号或邮箱"
          />
          <CodeButton ref="codeButton" :send="sendCode" />
        </div>
      </div>
      <p v-if="sentTo" class="auth-note">验证码已发到 {{ sentTo }}</p>
      <label class="auth-field">
        <span>验证码</span>
        <UiInput
          v-model="form.code"
          icon="check"
          inputmode="numeric"
          :maxlength="6"
          placeholder="邮箱里的 6 位数字"
          autocomplete="one-time-code"
        />
      </label>
      <label class="auth-field">
        <span>新密码</span>
        <UiInput
          v-model="form.newPassword"
          icon="lock"
          type="password"
          placeholder="至少 8 位"
          autocomplete="new-password"
        />
      </label>
      <label class="auth-field">
        <span>确认新密码</span>
        <UiInput
          v-model="form.checkPassword"
          icon="lock"
          type="password"
          placeholder="再输入一次"
          autocomplete="new-password"
        />
      </label>
      <button
        class="btn primary auth-submit"
        type="submit"
        :disabled="submitting"
      >
        <AppIcon :name="submitting ? 'spinner' : 'key'" :size="17" />
        {{ submitting ? "设置中" : "设置新密码" }}
      </button>
    </form>

    <template #footer>
      <span>想起来了？</span>
      <router-link to="/user/login">去登录</router-link>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import AuthShell from "@/components/user/AuthShell.vue";
import CodeButton from "@/components/user/CodeButton.vue";
import {
  checkNewPassword,
  forgotPassword,
  resetPassword,
} from "@/services/account";

/**
 * 忘记密码（/user/forgot）：填账号或邮箱 → 验证码发到绑定的邮箱 → 填验证码和新密码。
 * 没绑邮箱的账号后端会说「请联系管理员重置密码」
 */
const route = useRoute();
const router = useRouter();

const form = reactive({
  account: typeof route.query.account === "string" ? route.query.account : "",
  code: "",
  newPassword: "",
  checkPassword: "",
});

const sentTo = ref("");
const submitting = ref(false);
const codeButton = ref<InstanceType<typeof CodeButton> | null>(null);

// 换了账号：之前发的验证码对不上了，可以马上重发
watch(
  () => form.account,
  () => {
    if (!sentTo.value) return;
    sentTo.value = "";
    codeButton.value?.reset();
  }
);

const sendCode = async () => {
  if (!form.account.trim()) {
    message.warning("先填账号或邮箱");
    return false;
  }
  const res = await forgotPassword(form.account);
  if (res.code !== 0) {
    message.error(res.message || "验证码没发出去");
    return false;
  }
  sentTo.value = res.data?.email ?? "";
  return true;
};

const handleSubmit = async () => {
  if (submitting.value) return;
  if (!form.account.trim()) {
    message.warning("先填账号或邮箱");
    return;
  }
  if (!/^\d{6}$/.test(form.code.trim())) {
    message.warning("请填邮箱里的 6 位验证码");
    return;
  }
  const problem = checkNewPassword(form.newPassword, form.checkPassword);
  if (problem) {
    message.warning(problem);
    return;
  }
  submitting.value = true;
  const res = await resetPassword({ ...form }).finally(() => {
    submitting.value = false;
  });
  if (res.code !== 0) {
    message.error(res.message || "没设置成功，稍后再试");
    return;
  }
  message.success("新密码设好了，登录吧");
  const account = form.account.trim();
  router.replace({
    path: "/user/login",
    query: account.includes("@") ? {} : { account },
  });
};
</script>
