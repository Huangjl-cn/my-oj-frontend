<template>
  <div id="app">
    <!-- 第一次跳转（含登录检查、没登录时转到介绍页）完成前不画，免得先闪一下图标栏 -->
    <template v-if="ready">
      <router-view v-if="route.meta.layout === 'bare'" />
      <AppLayout v-else />
      <template v-if="loggedInId">
        <ShareDialog />
        <ReportDialog />
        <PosterDialog />
      </template>
    </template>
    <DiveTransition />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useStore } from "vuex";

import ACCESS_ENUM from "@/access/accessEnum";
import checkAccess from "@/access/checkAccess";
import DiveTransition from "@/components/brand/DiveTransition.vue";
import ReportDialog from "@/components/chat/ReportDialog.vue";
import ShareDialog from "@/components/chat/ShareDialog.vue";
import PosterDialog from "@/components/poster/PosterDialog.vue";
import { initChat, resetChat, useChat } from "@/composables/useChat";
import { forgetAiSetting } from "@/services/companion";
import { resetFriends } from "@/composables/useFriends";
import {
  initNotifications,
  resetNotifications,
} from "@/composables/useNotifications";
import { initPresence, resetPresence } from "@/composables/usePresence";
import { start, stop } from "@/composables/useRealtime";
import { closePoster } from "@/composables/usePoster";
import { closeReport } from "@/composables/useReport";
import { closeShare } from "@/composables/useShare";
import { useTheme } from "@/composables/useTheme";
import AppLayout from "@/layouts/AppLayout.vue";
import { setTitleCount } from "@/utils/titleBadge";

const route = useRoute();
const ready = ref(false);
void useRouter()
  .isReady()
  .finally(() => {
    ready.value = true;
  });
useTheme();

// 登录后连上推送通道（新消息、好友申请），退出或被封号时断开
const store = useStore();
const loggedInId = computed(() => {
  const user = store.state.user.loginUser;
  return checkAccess(user, ACCESS_ENUM.USER) && user?.id != null
    ? String(user.id)
    : "";
});
watch(
  loggedInId,
  (id) => {
    // AI 设置是按人的，换了账号（或退出）不能沿用上一个人的
    forgetAiSetting();
    if (id) {
      initChat(id);
      initNotifications();
      initPresence(id);
      start();
    } else {
      stop();
      resetChat();
      resetNotifications();
      resetFriends();
      resetPresence();
      closeShare();
      closeReport();
      closePoster();
    }
  },
  { immediate: true }
);

const { badge } = useChat();
watch(
  () => badge.value.count,
  (count) => setTitleCount(count),
  { immediate: true }
);
</script>
