<template>
  <div class="page">
    <section class="panel page-head me">
      <UserAvatar
        :avatar="loginUser.userAvatar"
        :name="loginUser.userName || loginUser.userAccount"
        :size="52"
        zoomable
      />
      <div class="who">
        <h1>{{ loginUser.userName || "未设置昵称" }}</h1>
        <p class="head-sub">
          @{{ loginUser.userAccount || "--" }}
          <span aria-hidden="true">·</span>
          {{ formatUserRole(loginUser.userRole) }}
          <template v-if="joined">
            <span aria-hidden="true">·</span>
            {{ joined }} 加入
          </template>
        </p>
      </div>
      <div class="head-end">
        <router-link
          v-if="loginUser.id"
          class="btn sm"
          :to="`/u/${loginUser.id}`"
        >
          <AppIcon name="user" :size="15" />
          我的主页
        </router-link>
        <router-link class="btn sm" to="/stats">
          <AppIcon name="chart" :size="15" />
          学习统计
        </router-link>
      </div>
    </section>

    <!-- 两列：左边别人看得到的（资料、谁能找我），右边自己用的（AI 陪练、密码） -->
    <div class="settings">
      <div class="column">
        <section class="panel form-panel">
          <h2>个人资料</h2>
          <p class="form-hint">昵称、简介和头像别人都能看到。</p>
          <form class="profile-form" @submit.prevent="saveProfile">
            <div class="avatar-side">
              <UserAvatar
                :avatar="profileForm.userAvatar"
                :name="profileForm.userName || loginUser.userAccount"
                :size="84"
              />
              <button
                class="btn sm"
                type="button"
                :aria-expanded="pickerOpen"
                @click="pickerOpen = !pickerOpen"
              >
                {{ pickerOpen ? "收起" : "换头像" }}
              </button>
            </div>
            <div class="profile-fields">
              <label class="field">
                <span class="field-label">昵称</span>
                <UiInput
                  v-model="profileForm.userName"
                  autocomplete="nickname"
                  placeholder="别人看到的名字"
                />
              </label>
              <label class="field">
                <span class="field-label">简介</span>
                <textarea
                  v-model="profileForm.userProfile"
                  class="textarea"
                  rows="3"
                  placeholder="一句话介绍自己"
                ></textarea>
              </label>
            </div>
            <div v-if="pickerOpen" class="picker">
              <AvatarPicker v-model="profileForm.userAvatar" uploadable />
            </div>
            <footer class="form-actions">
              <p v-if="profileError" class="form-error">{{ profileError }}</p>
              <button
                class="btn primary sm"
                type="submit"
                :disabled="profileSaving"
              >
                <AppIcon name="check" :size="16" />
                {{ profileSaving ? "保存中" : "保存资料" }}
              </button>
            </footer>
          </form>
        </section>

        <section class="panel form-panel password-panel">
          <h2>账号安全</h2>
          <p class="form-hint">邮箱用来找回密码</p>
          <dl class="security">
            <div class="security-row">
              <dt>邮箱</dt>
              <dd v-if="loginUser.email" class="security-value">
                {{ loginUser.email }}
              </dd>
              <dd v-else class="security-value warn">还没绑定</dd>
              <dd>
                <button
                  :class="['btn', 'sm', { primary: !loginUser.email }]"
                  type="button"
                  @click="bindOpen = true"
                >
                  <AppIcon name="mail" :size="15" />
                  {{ loginUser.email ? "换邮箱" : "绑定邮箱" }}
                </button>
              </dd>
            </div>
            <div v-if="lastLogin" class="security-row">
              <dt>上次登录</dt>
              <dd class="security-value num" :title="lastLoginTip">
                {{ lastLogin }}
              </dd>
            </div>
          </dl>
          <h3 class="sub-title">修改密码</h3>
          <form class="password-form" @submit.prevent="savePassword">
            <div class="field">
              <span class="field-label label-row">
                旧密码
                <router-link class="label-link" :to="forgotLink">
                  忘记密码？
                </router-link>
              </span>
              <UiInput
                v-model="passwordForm.oldPassword"
                icon="lock"
                type="password"
                autocomplete="current-password"
                placeholder="现在的密码"
              />
            </div>
            <label class="field">
              <span class="field-label">新密码</span>
              <UiInput
                v-model="passwordForm.newPassword"
                icon="lock"
                type="password"
                autocomplete="new-password"
                placeholder="至少 8 位"
              />
            </label>
            <footer class="form-actions">
              <p v-if="passwordError" class="form-error">{{ passwordError }}</p>
              <button
                class="btn primary sm"
                type="submit"
                :disabled="passwordSaving"
              >
                <AppIcon name="lock" :size="16" />
                {{ passwordSaving ? "修改中" : "修改密码" }}
              </button>
            </footer>
          </form>
        </section>
      </div>

      <div class="column">
        <section class="panel form-panel">
          <h2>AI 陪练</h2>
          <p class="form-hint">鸭鸭用你自己的 DeepSeek Key</p>
          <AiSettingForm />
        </section>

        <section class="panel form-panel">
          <h2>消息和主页</h2>
          <p class="form-hint">陌生人在你回复前只能发一条</p>
          <MessageSettings />
        </section>
      </div>
    </div>

    <EmailBindDialog
      v-model:visible="bindOpen"
      :current="loginUser.email"
      @done="onEmailBound"
    />
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useStore } from "vuex";

import AiSettingForm from "@/components/companion/AiSettingForm.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import AvatarPicker from "@/components/user/AvatarPicker.vue";
import EmailBindDialog from "@/components/user/EmailBindDialog.vue";
import MessageSettings from "@/components/user/MessageSettings.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import {
  DEFAULT_USER_AVATAR,
  normalizeUserAvatar,
} from "@/constants/userAvatars";
import { checkNewPassword, formatLastLogin } from "@/services/account";
import { formatDateTime } from "@/utils/dateTime";
import { formatUserRole } from "@/utils/userRole";
import { UserControllerService } from "../../../generated";

/**
 * 个人中心：顶上一条是自己（头像、名字、账号、加入时间）和去「我的主页」「学习统计」的入口，
 * 做题进度和日历都在那两页。下面两列设置，左右差不多高
 */
const store = useStore();
const profileSaving = ref(false);
const passwordSaving = ref(false);
const profileError = ref("");
const passwordError = ref("");
const loginUser = computed(() => store.state.user.loginUser);
const joined = computed(() =>
  loginUser.value.createTime
    ? formatDateTime(loginUser.value.createTime).slice(0, 10)
    : ""
);
/** 挑头像的面板：点「换头像」才展开，保存后收起 */
const pickerOpen = ref(false);
const profileForm = reactive({
  userName: "",
  userAvatar: DEFAULT_USER_AVATAR,
  userProfile: "",
});
/** 上次登录（这次之前那一次）：时间 · IP */
const lastLogin = computed(() =>
  formatLastLogin(loginUser.value.lastLoginTime, loginUser.value.lastLoginIp)
);
const lastLoginTip = "不是你登录的？改个密码";

const bindOpen = ref(false);
const onEmailBound = () => {
  void store.dispatch("user/getLoginUser");
};

const passwordForm = reactive({
  oldPassword: "",
  newPassword: "",
});

/** 忘了旧密码：去找回密码页，账号帮他填好（找回后要重新登录） */
const forgotLink = computed(() => ({
  path: "/user/forgot",
  query: loginUser.value.userAccount
    ? { account: loginUser.value.userAccount }
    : {},
}));

watch(
  loginUser,
  (user) => {
    Object.assign(profileForm, {
      userName: user.userName ?? "",
      userAvatar: normalizeUserAvatar(user.userAvatar),
      userProfile: user.userProfile ?? "",
    });
  },
  { immediate: true }
);

onMounted(async () => {
  try {
    await store.dispatch("user/getLoginUser");
  } catch {
    message.error("加载个人资料失败");
  }
});

const saveProfile = async () => {
  const userName = profileForm.userName.trim();
  if (!userName) {
    profileError.value = "昵称不能为空";
    return;
  }

  profileSaving.value = true;
  profileError.value = "";
  try {
    const response = await UserControllerService.updateMyUser({
      userName,
      userAvatar: profileForm.userAvatar,
      userProfile: profileForm.userProfile.trim(),
    });
    if (response.code !== 0) {
      profileError.value = response.message || "保存个人资料失败";
      return;
    }
    await store.dispatch("user/getLoginUser");
    pickerOpen.value = false;
    message.success("个人资料已更新");
  } catch {
    profileError.value = "保存个人资料失败";
  } finally {
    profileSaving.value = false;
  }
};

const savePassword = async () => {
  passwordError.value = "";
  if (!passwordForm.oldPassword) {
    passwordError.value = "请输入旧密码";
    return;
  }
  const problem = checkNewPassword(passwordForm.newPassword);
  if (problem) {
    passwordError.value = problem;
    return;
  }

  passwordSaving.value = true;
  try {
    const response = await UserControllerService.updateMyPassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword,
      checkPassword: passwordForm.newPassword,
    });
    if (response.code !== 0) {
      passwordError.value = response.message || "修改密码失败";
      return;
    }
    Object.assign(passwordForm, { oldPassword: "", newPassword: "" });
    message.success("密码已修改");
  } catch {
    passwordError.value = "修改密码失败";
  } finally {
    passwordSaving.value = false;
  }
};
</script>

<style scoped>
/* ===== 顶上一条：头像 + 名字，右边两个入口 ===== */
.me {
  gap: 14px 16px;
}

.who {
  display: grid;
  min-width: 0;
}

.me h1 {
  display: block;
  overflow: hidden;
  font-size: 24px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.me .head-sub span {
  margin: 0 4px;
  color: var(--faint);
}

/* ===== 两列设置：左边资料和消息，右边 AI 陪练和密码 ===== */
.settings {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  gap: var(--page-gap);
}

.column {
  display: grid;
  gap: var(--page-gap);
}

/* 个人资料：左边大头像和「换头像」，右边昵称简介；挑头像的面板展开在下面，占一整行 */
.profile-form {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 18px 26px;
}

.avatar-side {
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 14px;
  padding-top: 4px;
}

.profile-fields {
  display: grid;
  gap: 16px;
}

.picker {
  grid-column: 1 / -1;
  padding: 14px 16px 16px;
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--fill) 55%, transparent);
  animation: page-enter var(--motion-fast) var(--ease-out);
}

.profile-form .form-actions {
  grid-column: 1 / -1;
}

/* 账号安全：邮箱、上次登录，一行一项 */
.security {
  display: grid;
  gap: 10px;
  margin: 0 0 22px;
}

.security-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  min-height: 34px;
}

.security dt {
  color: var(--body);
  font-size: 13px;
  font-weight: 500;
}

.security dd {
  margin: 0;
}

.security-value {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.security-value.warn {
  color: var(--warning);
}

.sub-title {
  margin: 0 0 14px;
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}

/* 修改密码：面板够宽时三个框排一行 */
.password-panel {
  container: password / inline-size;
}

.password-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 14px;
}

@container password (max-width: 520px) {
  .password-form {
    grid-template-columns: minmax(0, 1fr);
  }
}

.password-form .form-actions {
  grid-column: 1 / -1;
}

/* 标签一行右边放个链接（忘记密码？），和登录页一样 */
.label-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.label-link {
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 400;
  text-decoration: none;
}

.label-link:hover {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.form-actions .form-error {
  margin-right: auto;
}

@media (max-width: 1100px) {
  .settings {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .me .head-end {
    margin-left: 0;
  }

  .profile-form {
    grid-template-columns: minmax(0, 1fr);
  }

  .avatar-side {
    grid-auto-flow: column;
    justify-content: start;
    align-items: center;
  }
}
</style>
