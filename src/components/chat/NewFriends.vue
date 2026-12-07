<template>
  <div class="new-friends">
    <header class="head">
      <h2>新朋友</h2>
    </header>
    <div class="rows">
      <div v-for="request in requests" :key="request.id" class="row">
        <UserAvatar
          :avatar="request.user.userAvatar"
          :name="request.user.userName"
          :size="40"
        />
        <div class="text">
          <strong>{{ request.user.userName }}</strong>
          <span :title="request.user.userProfile">{{
            request.user.userProfile || "想加你为好友"
          }}</span>
        </div>
        <time class="time">{{ formatListTime(request.createTime) }}</time>
        <button
          class="btn sm"
          type="button"
          :disabled="busy === request.id"
          @click="answer(request.id, false)"
        >
          忽略
        </button>
        <button
          class="btn sm primary"
          type="button"
          :disabled="busy === request.id"
          @click="answer(request.id, true, request.user.id)"
        >
          通过
        </button>
      </div>
      <p v-if="requestsLoaded && !requests.length" class="empty">
        没有新的好友申请
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineEmits, onMounted, ref } from "vue";

import UserAvatar from "@/components/user/UserAvatar.vue";
import { useFriends } from "@/composables/useFriends";
import { formatListTime } from "@/services/chat";

const emit = defineEmits<{
  (event: "chat", userId: string): void;
}>();

const friends = useFriends();
const { requests, requestsLoaded } = friends;
const busy = ref("");

onMounted(() => void friends.loadRequests());

const answer = async (requestId: string, accept: boolean, userId = "") => {
  busy.value = requestId;
  const done = await friends.answer(requestId, accept);
  busy.value = "";
  // 通过了就直接去和他聊
  if (done && accept && userId) emit("chat", userId);
};
</script>

<style scoped>
.new-friends {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.head {
  display: flex;
  align-items: center;
  min-height: 40px;
  margin: 18px 22px 10px;
}

h2 {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
}

.rows {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 12px 12px;
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
}

.row + .row {
  background: linear-gradient(var(--line), var(--line)) center top /
    calc(100% - 20px) 1px no-repeat;
}

.text {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
}

.text strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.text span {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.time {
  flex: none;
  color: var(--faint);
  font-size: 12px;
}

.empty {
  margin: 40px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}
</style>
