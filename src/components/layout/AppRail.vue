<template>
  <nav class="rail" aria-label="主导航">
    <router-link to="/" class="rail-logo" aria-label="MyOJ 首页">
      <CompanionAvatar :size="38" />
    </router-link>

    <!-- 题库指向 /questions：首页 / 对没登录的人是介绍页 -->
    <router-link
      to="/questions"
      :class="['rail-btn', { on: section === 'problems' }]"
      style="--tint: var(--tint-blue)"
      data-tip="题库"
      aria-label="题库"
    >
      <AppIcon name="book" :size="21" />
    </router-link>
    <router-link
      v-if="isLoggedIn"
      to="/lists"
      :class="['rail-btn', { on: section === 'lists' }]"
      style="--tint: var(--tint-yellow)"
      data-tip="题单"
      aria-label="题单"
    >
      <AppIcon name="layers" :size="21" />
    </router-link>
    <router-link
      v-if="isLoggedIn"
      to="/notes"
      :class="['rail-btn', { on: section === 'notes' }]"
      style="--tint: var(--tint-violet)"
      data-tip="笔记"
      aria-label="笔记"
    >
      <AppIcon name="notebook" :size="21" />
    </router-link>
    <router-link
      to="/question_submit"
      :class="['rail-btn', { on: section === 'submissions' }]"
      style="--tint: var(--tint-green)"
      data-tip="提交记录"
      aria-label="提交记录"
    >
      <AppIcon name="list-checks" :size="21" />
    </router-link>
    <router-link
      v-if="isLoggedIn"
      to="/stats"
      :class="['rail-btn', { on: section === 'stats' }]"
      style="--tint: var(--tint-orange)"
      data-tip="学习统计"
      aria-label="学习统计"
    >
      <AppIcon name="chart" :size="21" />
    </router-link>
    <router-link
      v-if="isLoggedIn"
      to="/messages"
      :class="['rail-btn', 'with-badge', { on: section === 'messages' }]"
      style="--tint: var(--tint-rose)"
      data-tip="消息"
      :aria-label="badge.count ? `消息，${badge.count} 条未读` : '消息'"
    >
      <AppIcon name="message" :size="21" />
      <span v-if="badge.count" class="rail-badge num" aria-hidden="true">{{
        badgeText(badge.count)
      }}</span>
      <span v-else-if="badge.dot" class="rail-dot" aria-hidden="true" />
    </router-link>

    <template v-if="isLoggedIn">
      <hr />
      <RailMenu
        label="出题"
        icon="pen-square"
        style="--tint: var(--tint-pink)"
        :items="authorItems"
        :active="section === 'authoring'"
      />
      <RailMenu
        v-if="isAdmin"
        label="管理"
        icon="sliders"
        style="--tint: var(--tint-teal)"
        :items="adminItems"
        :active="section === 'admin'"
      />
    </template>

    <span class="gap" />

    <button
      class="rail-btn"
      type="button"
      :style="{ '--tint': isDark ? 'var(--tint-amber)' : 'var(--tint-indigo)' }"
      :data-tip="isDark ? '浅色模式' : '深色模式'"
      :aria-label="isDark ? '切换为浅色模式' : '切换为深色模式'"
      @click="toggleTheme"
    >
      <AppIcon :name="isDark ? 'sun' : 'moon'" :size="20" />
    </button>

    <div
      v-if="isLoggedIn"
      class="account"
      @mouseenter="showCard"
      @mouseleave="hideCard"
    >
      <RailMenu
        :label="loginUser.userName || '我的账号'"
        :items="accountItems"
        :active="section === 'profile'"
        no-tip
        @toggle="onAccountMenu"
      >
        <template #trigger>
          <UserAvatar
            :avatar="loginUser.userAvatar"
            :name="loginUser.userName"
            :size="32"
          />
        </template>
        <template #header>
          <strong class="who">{{ loginUser.userName || "未设置昵称" }}</strong>
          <span class="who-sub">
            @{{ loginUser.userAccount || "--" }} ·
            {{ formatUserRole(loginUser.userRole) }}
          </span>
        </template>
      </RailMenu>
      <UserHoverCard v-if="cardOpen" :user="loginUser" />
    </div>
    <router-link
      v-else
      to="/user/login"
      class="rail-btn"
      data-tip="登录"
      aria-label="登录"
    >
      <AppIcon name="log-in" :size="20" />
    </router-link>

    <ConfirmDialog
      v-model:visible="showLogoutDialog"
      title="退出登录"
      message="确定退出当前账号并返回登录页面吗？"
      confirm-text="退出登录"
      tone="danger"
      @confirm="confirmLogout"
    />
  </nav>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useStore } from "vuex";

import ACCESS_ENUM from "@/access/accessEnum";
import checkAccess from "@/access/checkAccess";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import RailMenu from "@/components/layout/RailMenu.vue";
import UserHoverCard from "@/components/layout/UserHoverCard.vue";
import { RailMenuItem } from "@/components/layout/railMenu";
import AppIcon from "@/components/ui/AppIcon.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { usePendingFeedback } from "@/composables/usePendingFeedback";
import { usePendingReports } from "@/composables/usePendingReports";
import { usePendingReviews } from "@/composables/usePendingReviews";
import { useSubmitCalendar } from "@/composables/useSubmitCalendar";
import { useTheme } from "@/composables/useTheme";
import { badgeText } from "@/services/chat";
import { formatUserRole } from "@/utils/userRole";
import { UserControllerService } from "../../../generated";

const route = useRoute();
const router = useRouter();
const store = useStore();
const { isDark, toggleTheme } = useTheme();
const showLogoutDialog = ref(false);
const { badge } = useChat();

const loginUser = computed(() => store.state.user.loginUser ?? {});
const isLoggedIn = computed(() =>
  checkAccess(loginUser.value, ACCESS_ENUM.USER)
);
const isAdmin = computed(() => checkAccess(loginUser.value, ACCESS_ENUM.ADMIN));

// ===== 头像悬停卡片：停一下才出现，移开稍后消失；菜单打开时不显示 =====
const CARD_OPEN_DELAY = 250;
const CARD_CLOSE_DELAY = 120;
const cardOpen = ref(false);
const menuOpen = ref(false);
let cardTimer: number | undefined;

const showCard = () => {
  if (menuOpen.value) return;
  window.clearTimeout(cardTimer);
  cardTimer = window.setTimeout(() => (cardOpen.value = true), CARD_OPEN_DELAY);
};
const hideCard = () => {
  window.clearTimeout(cardTimer);
  cardTimer = window.setTimeout(
    () => (cardOpen.value = false),
    CARD_CLOSE_DELAY
  );
};
const onAccountMenu = (open: boolean) => {
  menuOpen.value = open;
  if (open) {
    window.clearTimeout(cardTimer);
    cardOpen.value = false;
  }
};
onBeforeUnmount(() => window.clearTimeout(cardTimer));

// 换账号或退出后，卡片里的数字重新取
const { reset: resetCalendar } = useSubmitCalendar();
watch(
  () => loginUser.value?.id,
  () => resetCalendar()
);

/** 当前页面属于图标栏的哪一项 */
const section = computed(() => {
  const path = route.path;
  if (
    path === "/" ||
    path.startsWith("/questions") ||
    path.startsWith("/problem")
  ) {
    return "problems";
  }
  if (path.startsWith("/question_submit")) return "submissions";
  if (path.startsWith("/stats")) return "stats";
  if (path.startsWith("/lists")) return "lists";
  if (path.startsWith("/notes")) return "notes";
  if (path.startsWith("/messages")) return "messages";
  if (["/add/question", "/update/question", "/my/question"].includes(path)) {
    return "authoring";
  }
  if (path.startsWith("/manage")) return "admin";
  if (path.startsWith("/profile")) return "profile";
  return "";
});

const authorItems: RailMenuItem[] = [
  { label: "创建题目", icon: "plus", to: "/add/question" },
  { label: "我的题目", icon: "files", to: "/my/question" },
];

// 管理员：「题目管理」上显示待审核的题数，有待审核的直接打开待审核列表；「题目反馈」「举报处理」上是待处理的条数
const { count: pendingReviews, refresh: refreshPendingReviews } =
  usePendingReviews();
const { count: pendingFeedback, refresh: refreshPendingFeedback } =
  usePendingFeedback();
const { count: pendingReports, refresh: refreshPendingReports } =
  usePendingReports();
watch(
  isAdmin,
  (admin) => {
    if (admin) {
      void refreshPendingReviews();
      void refreshPendingFeedback();
      void refreshPendingReports();
    }
  },
  { immediate: true }
);

const adminItems = computed<RailMenuItem[]>(() => [
  {
    label: "题目管理",
    icon: "book",
    to: pendingReviews.value
      ? "/manage/question/?review=pending"
      : "/manage/question/",
    badge: pendingReviews.value,
  },
  {
    label: "题目反馈",
    icon: "message-alert",
    to: "/manage/feedback",
    badge: pendingFeedback.value,
  },
  { label: "用户管理", icon: "users", to: "/manage/user" },
  { label: "图片管理", icon: "image", to: "/manage/image" },
  {
    label: "举报处理",
    icon: "flag",
    to: "/manage/report",
    badge: pendingReports.value,
  },
]);

const accountItems = computed<RailMenuItem[]>(() => [
  { label: "我的主页", icon: "user", to: `/u/${loginUser.value?.id ?? ""}` },
  { label: "个人中心", icon: "settings", to: "/profile" },
  {
    label: "退出登录",
    icon: "log-out",
    danger: true,
    action: () => {
      showLogoutDialog.value = true;
    },
  },
]);

const confirmLogout = async () => {
  const response = await UserControllerService.userLogout();
  if (response.code !== 0) {
    message.error(response.message || "退出登录失败");
    return;
  }
  showLogoutDialog.value = false;
  await store.dispatch("user/getLoginUser");
  void router.push({ path: "/user/login" });
};
</script>

<style scoped>
/* 上下边距照着 tokens.css 的版式线算：鸭子和做题页的工具栏居中对齐（工具栏在面板 1px 的边框里面），
   最下面的头像和做题页、笔记页面板的底边对齐 */
.rail {
  --logo-size: 44px;
  /* 头像 32px，放在 42px 的按钮里，下面空 5px */
  --avatar-inset: 5px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: calc(
      var(--page-top) + 1px + (var(--bar-height) - var(--logo-size)) / 2
    )
    0 calc(var(--foot-height) + var(--page-bottom) - var(--avatar-inset));
  height: 100%;
}

.rail-logo {
  width: var(--logo-size);
  height: var(--logo-size);
  display: grid;
  place-items: center;
  margin-bottom: 16px;
  border-radius: var(--radius-md);
  --mascot-fill: var(--bg);
}

.rail hr {
  width: 26px;
  border: none;
  border-top: 1px solid var(--line-strong);
  margin: 10px 0;
}

.gap {
  flex: 1;
}

.rail :deep(.rail-btn) {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  text-decoration: none;
  transition: color var(--motion-fast) ease,
    background-color var(--motion-fast) ease;
}

.rail :deep(.rail-btn:hover) {
  color: var(--ink);
  background: var(--fill-strong);
}

.rail :deep(.rail-btn > svg) {
  transition: transform var(--motion-fast) var(--ease-out);
}

/* 悬停（键盘聚焦也一样）时图标换成这一项自己的颜色（--tint，见 tokens.css），底色淡淡带一点；
   选中的一项一直是自己的颜色（见下面的 .on）。
   窄屏变成底部栏时悬停不上色（见下面的 720px），手机上点完不会一直留着颜色 */
.rail :deep(.rail-btn:hover),
.rail :deep(.rail-btn:focus-visible) {
  color: var(--tint, var(--ink));
  background: color-mix(in srgb, var(--tint, var(--ink)) 11%, transparent);
}

.rail :deep(.rail-btn.on:hover) {
  color: var(--tint, var(--ink));
  background: var(--panel);
}

.rail :deep(.rail-btn:hover > svg) {
  transform: scale(1.08);
}

@media (prefers-reduced-motion: reduce) {
  .rail :deep(.rail-btn:hover > svg) {
    transform: none;
  }
}

.rail :deep(.rail-btn.on) {
  color: var(--tint, var(--ink));
  background: var(--panel);
  border-color: var(--line);
  box-shadow: var(--shadow-panel);
}

/* 消息：未读数（好友申请也算）；只有免打扰、陌生人的未读时亮一个小圆点 */
.with-badge {
  position: relative;
}

/* 和「管理」菜单角上的数字一样（RailMenu.vue） */
.rail-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: var(--radius-pill);
  background: var(--danger);
  color: #fff;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 16px;
  text-align: center;
  pointer-events: none;
}

.rail-dot {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--danger);
  pointer-events: none;
}

.account {
  position: relative;
}

.who {
  display: block;
  color: var(--ink);
  font-size: 14px;
}

.who-sub {
  color: var(--muted);
  font-size: 12.5px;
}

/* 窄屏：图标栏移到底部 */
@media (max-width: 720px) {
  .rail {
    flex-direction: row;
    justify-content: space-around;
    height: auto;
    padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
    background: var(--panel);
    border-top: 1px solid var(--line);
  }

  .rail-logo,
  .rail hr,
  .gap {
    display: none;
  }

  .rail :deep(.rail-btn:hover),
  .rail :deep(.rail-btn:focus-visible) {
    color: var(--muted);
    background: transparent;
  }

  .rail :deep(.rail-btn.on),
  .rail :deep(.rail-btn.on:hover) {
    color: var(--tint, var(--ink));
    background: var(--panel);
  }

  .rail :deep(.rail-btn:hover > svg) {
    transform: none;
  }

  /* 图标栏在底部时卡片没地方放 */
  .account :deep(.hover-card) {
    display: none;
  }
}
</style>
