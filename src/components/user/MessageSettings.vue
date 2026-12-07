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
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useFriends } from "@/composables/useFriends";
import { UserControllerService } from "../../../generated";

/**
 * 个人中心「消息」：谁能给我发消息（所有人 / 只有好友），黑名单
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

const save = async (value: string) => {
  if (saving.value || value === permission.value) return;
  saving.value = true;
  try {
    const response = await UserControllerService.updateMyUser({
      messagePermission: value,
    });
    if (response.code !== 0) throw new Error(response.message || "保存失败");
    await store.dispatch("user/getLoginUser");
    message.success("已保存");
  } catch (error) {
    message.error(error instanceof Error ? error.message : "保存失败");
  } finally {
    saving.value = false;
  }
};

const unblock = (userId: string) => friends.unblock(userId);

onMounted(() => void friends.loadBlocked());
</script>

<style scoped>
.message-settings {
  display: grid;
  gap: 16px;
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
