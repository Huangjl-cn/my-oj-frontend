<template>
  <div class="user-card">
    <div class="who">
      <UserAvatar :avatar="card.userAvatar" :name="card.userName" :size="52" />
      <div class="who-text">
        <strong :title="card.userName">{{
          card.remark || card.userName
        }}</strong>
        <span v-if="card.remark" class="sub">{{ card.userName }}</span>
        <span class="sub num">通过 {{ card.solvedCount }} 题</span>
        <PresenceText v-if="!card.self" :user-id="card.id" />
      </div>
    </div>
    <p v-if="card.userProfile" class="bio">{{ card.userProfile }}</p>

    <div class="actions">
      <button class="btn sm" type="button" @click="home">
        <AppIcon name="user" :size="15" />
        主页
      </button>
      <template v-if="card.self" />
      <template v-else-if="card.blocked">
        <span class="note">已拉黑</span>
        <button class="btn sm" type="button" :disabled="busy" @click="unblock">
          移出黑名单
        </button>
      </template>
      <template v-else>
        <button
          v-if="card.requestId"
          class="btn sm primary"
          type="button"
          :disabled="busy"
          @click="accept"
        >
          <AppIcon name="user-check" :size="15" />
          通过申请
        </button>
        <button
          v-else-if="!card.friend"
          class="btn sm"
          type="button"
          :disabled="busy || card.requestSent"
          @click="add"
        >
          <AppIcon
            :name="card.requestSent ? 'check' : 'user-plus'"
            :size="15"
          />
          {{ card.requestSent ? "已申请" : "加好友" }}
        </button>
        <button
          :class="['btn', 'sm', { primary: card.friend }]"
          type="button"
          @click="chat"
        >
          <AppIcon name="message" :size="15" />
          发消息
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineEmits, defineProps, PropType, ref } from "vue";
import { useRouter } from "vue-router";

import PresenceText from "@/components/chat/PresenceText.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useFriends } from "@/composables/useFriends";
import { UserCard } from "@/services/friend";

/**
 * 一个人的卡片：头像、昵称、简介、通过题数，加好友 / 通过申请 / 发消息
 */
const props = defineProps({
  card: { type: Object as PropType<UserCard>, required: true },
  /** 打开主页时停在哪一栏（看出题人时是「出的题」） */
  homeTab: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "changed"): void;
  (event: "navigate"): void;
}>();

const router = useRouter();
const friends = useFriends();
const busy = ref(false);

const run = async (action: () => Promise<unknown>) => {
  busy.value = true;
  try {
    await action();
    emit("changed");
  } finally {
    busy.value = false;
  }
};

const add = () => run(() => friends.addFriend(props.card.id));
const accept = () => run(() => friends.answer(props.card.requestId, true));
const unblock = () => run(() => friends.unblock(props.card.id));

const home = () => {
  emit("navigate");
  void router.push({
    path: `/u/${props.card.id}`,
    query: props.homeTab ? { tab: props.homeTab } : {},
  });
};

const chat = () => {
  emit("navigate");
  void router.push({ path: "/messages", query: { u: props.card.id } });
};
</script>

<style scoped>
.user-card {
  display: grid;
  gap: 14px;
}

.who {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.who-text {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.who-text strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 16px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sub {
  color: var(--muted);
  font-size: 12.5px;
}

.bio {
  margin: 0;
  color: var(--body);
  font-size: 13.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.note {
  margin-right: auto;
  color: var(--muted);
  font-size: 13px;
}
</style>
