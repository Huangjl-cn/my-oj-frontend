<template>
  <div class="message-settings">
    <div class="field">
      <span class="field-label">谁能给我发消息</span>
      <UiSegmented
        :model-value="permission"
        :options="OPTIONS"
        label="谁能给我发消息"
        @update:model-value="save"
      />
    </div>
    <div class="field inline">
      <span class="field-label">主页显示做题记录</span>
      <UiSwitch
        :model-value="showSolved"
        label="主页显示做题记录"
        :disabled="saving"
        @update:model-value="saveShowSolved"
      />
    </div>
    <div class="field inline">
      <span class="label-stack">
        <span class="field-label">显示在线状态</span>
        <span class="hint">关了也看不到好友的</span>
      </span>
      <UiSwitch
        :model-value="showOnline"
        label="显示在线状态"
        :disabled="saving"
        @update:model-value="saveShowOnline"
      />
    </div>
    <div class="field">
      <span class="field-label">黑名单</span>
      <div v-if="blocked.length" class="blocked">
        <div v-for="user in blocked" :key="user.id" class="blocked-row">
          <UserAvatar
            :avatar="user.userAvatar"
            :name="user.userName"
            :size="28"
          />
          <span class="name" :title="user.userName">{{ user.userName }}</span>
          <button class="btn sm" type="button" @click="unblock(user.id)">
            移出
          </button>
        </div>
      </div>
      <p v-else-if="blockedLoaded" class="empty">没有拉黑的人</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onMounted, ref } from "vue";
import { useStore } from "vuex";

import UiSegmented from "@/components/ui/UiSegmented.vue";
import UiSwitch from "@/components/ui/UiSwitch.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useFriends } from "@/composables/useFriends";
import { usePresence } from "@/composables/usePresence";
import { UserControllerService } from "../../../generated";

/**
 * 个人中心「消息和主页」：谁能给我发消息（所有人 / 只有好友），主页显示不显示做题记录，
 * 显示不显示在线状态（关了也看不到好友的），黑名单
 */
const OPTIONS = [
  { value: "all", label: "所有人" },
  { value: "friends", label: "只有好友" },
];

const store = useStore();
const friends = useFriends();
const { blocked, blockedLoaded } = friends;
const saving = ref(false);

const permission = computed(() =>
  store.state.user.loginUser?.messagePermission === "friends"
    ? "friends"
    : "all"
);

/** 没设过（老账号）也是显示 */
const showSolved = computed(
  () => store.state.user.loginUser?.showSolved !== false
);

/** 没设过（老账号）也是显示 */
const showOnline = computed(
  () => store.state.user.loginUser?.showOnline !== false
);

const presence = usePresence();

const update = async (change: {
  messagePermission?: string;
  showSolved?: boolean;
  showOnline?: boolean;
}) => {
  saving.value = true;
  try {
    const response = await UserControllerService.updateMyUser(change);
    if (response.code !== 0) throw new Error(response.message || "保存失败");
    await store.dispatch("user/getLoginUser");
    if (change.showOnline !== undefined) void presence.reload();
    message.success("已保存");
  } catch (error) {
    message.error(error instanceof Error ? error.message : "保存失败");
  } finally {
    saving.value = false;
  }
};

const save = (value: string) => {
  if (saving.value || value === permission.value) return;
  void update({ messagePermission: value });
};

const saveShowSolved = (value: boolean) => {
  if (saving.value) return;
  void update({ showSolved: value });
};

const saveShowOnline = (value: boolean) => {
  if (saving.value) return;
  void update({ showOnline: value });
};

const unblock = (userId: string) => friends.unblock(userId);

onMounted(() => void friends.loadBlocked());
</script>

<style scoped>
.message-settings {
  display: grid;
  gap: 16px;
}

/* 开关和名字在一行 */
.field.inline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.label-stack {
  display: grid;
  gap: 2px;
}

.label-stack .field-label {
  color: var(--body);
  font-size: 13px;
  font-weight: 500;
}

.hint {
  color: var(--faint);
  font-size: 12.5px;
}

.blocked {
  display: grid;
  gap: 2px;
}

.blocked-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.empty {
  margin: 0;
  color: var(--faint);
  font-size: 13px;
}
</style>
