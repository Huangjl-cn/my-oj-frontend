<template>
  <AuthShell
    title="创建账号"
    subtitle="注册后，做过的题和草稿都会记下来"
    mood="excited"
  >
    <form class="auth-form" @submit.prevent="handleSubmit">
      <label class="auth-field">
        <span>账号</span>
        <UiInput
          v-model="form.userAccount"
          icon="user"
          placeholder="4–20 位字母、数字或下划线"
          autocomplete="username"
        />
      </label>
      <label class="auth-field">
        <span>昵称</span>
        <UiInput
          v-model="form.userName"
          icon="edit"
          placeholder="别人看到的名字"
          autocomplete="nickname"
        />
      </label>
      <label class="auth-field">
        <span>邮箱</span>
        <UiInput
          v-model="form.email"
          icon="mail"
          type="email"
          placeholder="忘记密码时用来找回"
          autocomplete="email"
        />
      </label>
      <div class="auth-field">
        <span>验证码</span>
        <div class="auth-row">
          <UiInput
            v-model="form.emailCode"
            icon="check"
            inputmode="numeric"
            :maxlength="6"
            placeholder="邮箱里的 6 位数字"
            autocomplete="one-time-code"
            aria-label="验证码"
          />
          <CodeButton :send="sendCode" />
        </div>
      </div>
      <label class="auth-field">
        <span>密码</span>
        <UiInput
          v-model="form.userPassword"
          icon="lock"
          type="password"
          placeholder="至少 8 位"
          autocomplete="new-password"
        />
      </label>
      <label class="auth-field">
        <span>确认密码</span>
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
        <AppIcon :name="submitting ? 'spinner' : 'check'" :size="17" />
        {{ submitting ? "注册中" : "注册" }}
      </button>
    </form>

    <template #footer>
      <span>已经有账号？</span>
      <router-link to="/user/login">去登录</router-link>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import AuthShell from "@/components/user/AuthShell.vue";
import CodeButton from "@/components/user/CodeButton.vue";
import {
  checkRegisterForm,
  isEmail,
  register,
  RegisterForm,
  sendEmailCode,
} from "@/services/account";

const form = reactive<RegisterForm>({
  userAccount: "",
  userName: "",
  email: "",
  emailCode: "",
  userPassword: "",
  checkPassword: "",
});

const router = useRouter();

const submitting = ref(false);

const sendCode = async () => {
  if (!isEmail(form.email)) {
    message.warning("先填一个有效的邮箱");
    return false;
  }
  const res = await sendEmailCode("register", form.email);
  if (res.code !== 0) {
    message.error(res.message || "验证码没发出去");
    return false;
  }
  message.success("验证码已发到邮箱");
  return true;
};

const handleSubmit = async () => {
  if (submitting.value) return;
  const problem = checkRegisterForm(form);
  if (problem) {
    message.warning(problem);
    return;
  }
  submitting.value = true;
  const res = await register(form).finally(() => {
    submitting.value = false;
  });
  if (res.code === 0) {
    message.success("注册成功，登录吧");
    router.replace({
      path: "/user/login",
      query: { account: form.userAccount.trim() },
    });
  } else {
    message.error(res.message || "注册失败，稍后再试");
  }
};
</script>
