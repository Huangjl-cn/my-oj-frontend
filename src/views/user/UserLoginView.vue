<template>
  <AuthShell title="欢迎回来" subtitle="登录后继续做题，进度和草稿都在">
    <form class="auth-form" @submit.prevent="handleSubmit">
      <label class="auth-field">
        <span>账号</span>
        <UiInput
          v-model="form.userAccount"
          icon="user"
          placeholder="请输入账号"
          autocomplete="username"
        />
      </label>
      <div class="auth-field">
        <span class="auth-label">
          密码
          <router-link :to="forgotLink">忘记密码？</router-link>
        </span>
        <UiInput
          v-model="form.userPassword"
          icon="lock"
          type="password"
          placeholder="请输入密码"
          autocomplete="current-password"
          aria-label="密码"
        />
      </div>
      <button
        class="btn primary auth-submit"
        type="submit"
        :disabled="submitting"
      >
        <AppIcon :name="submitting ? 'spinner' : 'log-in'" :size="17" />
        {{ submitText }}
      </button>
    </form>

    <template #footer>
      <span>还没有账号？</span>
      <router-link to="/user/register">注册一个</router-link>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useStore } from "vuex";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import AuthShell from "@/components/user/AuthShell.vue";
import { login } from "@/services/account";

const router = useRouter();
const route = useRoute();
const store = useStore();

// 刚注册完、刚重设完密码时带着账号过来
const form = reactive({
  userAccount:
    typeof route.query.account === "string" ? route.query.account : "",
  userPassword: "",
});

const submitting = ref(false);
const verifying = ref(false);

const submitText = computed(() => {
  if (verifying.value) return "验证中";
  return submitting.value ? "登录中" : "登录";
});

const forgotLink = computed(() => ({
  path: "/user/forgot",
  query: form.userAccount.trim() ? { account: form.userAccount.trim() } : {},
}));

const handleSubmit = async () => {
  if (submitting.value) return;
  if (!form.userAccount || !form.userPassword) {
    message.warning("请输入账号和密码");
    return;
  }
  submitting.value = true;
  const res = await login({ ...form }, () => {
    verifying.value = true;
  }).finally(() => {
    submitting.value = false;
    verifying.value = false;
  });
  if (res.code === 0) {
    await store.dispatch("user/getLoginUser");
    const requestedRedirect = route.query.redirect;
    const redirect =
      typeof requestedRedirect === "string" &&
      requestedRedirect.startsWith("/") &&
      !requestedRedirect.startsWith("//")
        ? requestedRedirect
        : "/";
    router.replace(redirect);
  } else {
    message.error(res.message || "登录失败，稍后再试");
  }
};
</script>
