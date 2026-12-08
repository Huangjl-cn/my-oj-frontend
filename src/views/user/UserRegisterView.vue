<template>
  <AuthShell
    :title="step === 1 ? '创建账号' : '验证邮箱'"
    :subtitle="
      step === 1 ? '注册后，做过的题和草稿都会记下来' : `验证码已发到 ${sentTo}`
    "
    :mood="step === 1 ? 'excited' : 'thinking'"
  >
    <!-- 两步都留在页面上（v-show）：回到第一步改邮箱时，第二步的重发倒数还在 -->
    <form v-show="step === 1" class="auth-form" @submit.prevent="next">
      <label class="auth-field">
        <span>邮箱</span>
        <UiInput
          ref="emailInput"
          v-model="form.email"
          icon="mail"
          type="email"
          placeholder="忘记密码时用来找回"
          autocomplete="email"
        />
      </label>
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
        <span>密码</span>
        <UiInput
          v-model="form.userPassword"
          icon="lock"
          type="password"
          placeholder="至少 8 位"
          autocomplete="new-password"
        />
      </label>
      <button class="btn primary auth-submit" type="submit" :disabled="sending">
        <AppIcon :name="sending ? 'spinner' : 'send'" :size="17" />
        {{ sending ? "发送中" : "下一步" }}
      </button>
    </form>

    <form v-show="step === 2" class="auth-form" @submit.prevent="handleSubmit">
      <div class="auth-field">
        <span>验证码</span>
        <div class="auth-row">
          <UiInput
            ref="codeInput"
            v-model="form.emailCode"
            icon="check"
            inputmode="numeric"
            :maxlength="6"
            placeholder="邮箱里的 6 位数字"
            autocomplete="one-time-code"
            aria-label="验证码"
          />
          <CodeButton ref="codeButton" :send="send" />
        </div>
      </div>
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
      <template v-if="step === 1">
        <span>已经有账号？</span>
        <router-link to="/user/login">去登录</router-link>
      </template>
      <template v-else>
        <span>邮箱填错了？</span>
        <button type="button" @click="back">返回修改</button>
      </template>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { nextTick, reactive, ref } from "vue";
import { useRouter } from "vue-router";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import AuthShell from "@/components/user/AuthShell.vue";
import CodeButton from "@/components/user/CodeButton.vue";
import {
  CODE_COOLDOWN_SECONDS,
  checkRegisterForm,
  checkRegisterStep,
  register,
  RegisterForm,
  registerStepOf,
  sendEmailCode,
} from "@/services/account";

/**
 * 注册（/user/register），两步：
 * 1. 邮箱、账号、密码 →「下一步」过人机校验、发验证码
 * 2. 填验证码 → 注册。账号、邮箱的问题退回第一步，填过的都还在
 * 昵称先用账号，之后在个人中心改
 */
const router = useRouter();

const form = reactive<RegisterForm>({
  email: "",
  userAccount: "",
  userPassword: "",
  emailCode: "",
});

const step = ref<1 | 2>(1);
const sending = ref(false);
const submitting = ref(false);
/** 验证码发到了哪个邮箱、什么时候发的：回来没改邮箱就不重发 */
const sentTo = ref("");
let sentAt = 0;

const emailInput = ref<InstanceType<typeof UiInput> | null>(null);
const codeInput = ref<InstanceType<typeof UiInput> | null>(null);
const codeButton = ref<InstanceType<typeof CodeButton> | null>(null);

/** 验证码 10 分钟有效 */
const CODE_TTL_MS = 10 * 60 * 1000;

const toCodeStep = async () => {
  step.value = 2;
  await nextTick();
  codeInput.value?.focus();
};

const send = async () => {
  const res = await sendEmailCode("register", form.email);
  if (res.code !== 0) {
    message.error(res.message || "验证码没发出去");
    return false;
  }
  sentTo.value = form.email.trim();
  sentAt = Date.now();
  form.emailCode = "";
  return true;
};

const next = async () => {
  if (sending.value) return;
  const problem = checkRegisterStep(form);
  if (problem) {
    message.warning(problem);
    return;
  }
  // 只改了账号或密码：刚发的验证码还能用，直接回去填
  if (sentTo.value === form.email.trim() && Date.now() - sentAt < CODE_TTL_MS) {
    await toCodeStep();
    return;
  }
  sending.value = true;
  const sent = await send().finally(() => {
    sending.value = false;
  });
  if (!sent) return;
  codeButton.value?.start(CODE_COOLDOWN_SECONDS);
  await toCodeStep();
};

const back = async () => {
  step.value = 1;
  await nextTick();
  emailInput.value?.focus();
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
    return;
  }
  message.error(res.message || "注册失败，稍后再试");
  if (registerStepOf(res) === 1) await back();
};
</script>
