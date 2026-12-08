<template>
  <button :class="['item', { on: active }]" type="button">
    <span class="avatar-wrap">
      <UserAvatar
        :avatar="conversation.peer?.userAvatar"
        :name="name"
        :size="40"
      />
      <PresenceDot :user-id="conversation.peer?.id" />
      <span
        v-if="conversation.unread && !conversation.muted"
        class="count corner num"
        >{{ badgeText(conversation.unread) }}</span
      >
      <span v-else-if="conversation.unread" class="dot corner" />
    </span>
    <span class="item-main">
      <span class="item-top">
        <span class="item-name" :title="name">{{ name }}</span>
        <AppIcon
          v-if="conversation.pinned"
          class="flag"
          name="pin"
          :size="12"
        />
        <AppIcon
          v-if="conversation.muted"
          class="flag"
          name="bell-off"
          :size="12"
        />
        <time class="item-time">{{
          formatListTime(conversation.lastMessageTime)
        }}</time>
      </span>
      <span class="item-preview">
        <template v-if="draft">
          <em class="draft">[草稿]</em>
          {{ draft }}
        </template>
        <template v-else>{{
          messagePreview(conversation.lastMessage, me)
        }}</template>
      </span>
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, defineProps, PropType } from "vue";

import PresenceDot from "@/components/chat/PresenceDot.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import {
  badgeText,
  Conversation,
  conversationName,
  formatListTime,
  messagePreview,
} from "@/services/chat";

/**
 * 会话列表里的一行：头像（右上角未读数，免打扰时是小圆点；右下角好友在线的绿点）、名字、置顶 / 免打扰、时间、摘要或草稿
 */
const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
  me: { type: String, required: true },
  active: { type: Boolean, default: false },
  draft: { type: String, default: "" },
});

const name = computed(() => conversationName(props.conversation));
</script>

<style scoped>
.item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.item:hover {
  background: var(--fill);
}

.item.on {
  background: var(--fill-strong);
}

.avatar-wrap {
  position: relative;
  flex: none;
  display: grid;
}

.item-main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 3px;
}

.item-top {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.item-name {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  font-weight: 650;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.flag {
  flex: none;
  color: var(--faint);
}

.item-time {
  flex: none;
  margin-left: auto;
  padding-left: 6px;
  color: var(--faint);
  font-size: 12px;
}

.item-preview {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.draft {
  color: var(--danger);
  font-style: normal;
}

.count {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--radius-pill);
  background: var(--danger);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--danger);
}

/* 头像右上角 */
.corner {
  position: absolute;
  top: -4px;
  right: -6px;
  box-shadow: 0 0 0 2px var(--panel);
}

.dot.corner {
  top: -1px;
  right: -1px;
}
</style>
