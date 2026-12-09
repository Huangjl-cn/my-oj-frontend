<template>
  <div :class="['row', { on: active, 'has-action': action }]">
    <button class="item" type="button" @click="emit('open')">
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
          <span v-if="doneFlag && conversation.done" class="done-flag"
            >已完成</span
          >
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
    <button
      v-if="action"
      class="row-action tip-up tip-end"
      type="button"
      :data-tip="action === 'done' ? '完成' : '移回消息'"
      :aria-label="`${action === 'done' ? '完成' : '移回消息'}：${name}`"
      @click="emit('action')"
    >
      <AppIcon :name="action === 'done' ? 'check' : 'undo'" :size="17" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, defineEmits, defineProps, PropType } from "vue";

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
 * 会话列表里的一行：头像（右上角未读数，免打扰时是小圆点；右下角好友在线的绿点）、名字、置顶 / 免打扰、时间、摘要或草稿。
 * action：鼠标移上去时右边的按钮（像飞书）：done 标为完成 / undone 移回消息列表
 */
const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
  me: { type: String, required: true },
  active: { type: Boolean, default: false },
  draft: { type: String, default: "" },
  action: { type: String as PropType<"done" | "undone" | "">, default: "" },
  /** 搜索结果里标出已完成的 */
  doneFlag: { type: Boolean, default: false },
});

const emit = defineEmits<{ (e: "open"): void; (e: "action"): void }>();

const name = computed(() => conversationName(props.conversation));
</script>

<style scoped>
.row {
  position: relative;
  border-radius: var(--radius-md);
}

.row:hover,
.row:has(:focus-visible) {
  background: var(--fill);
}

.row.on {
  background: var(--fill-strong);
}

.item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
  padding: 8px 10px;
  border: none;
  border-radius: inherit;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

/* 右边的「完成」：移上去才出现，盖住时间、给摘要让出位置 */
.row-action {
  position: absolute;
  top: 50%;
  right: 8px;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--muted);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%);
  transition: opacity var(--motion-fast) ease;
}

.row:hover .row-action,
.row:has(:focus-visible) .row-action {
  opacity: 1;
  pointer-events: auto;
}

.row-action:hover,
.row-action:focus-visible {
  background: var(--fill-strong);
  color: var(--ink);
}

.row.has-action:hover .item-time,
.row.has-action:has(:focus-visible) .item-time {
  visibility: hidden;
}

.row.has-action:hover .item-preview,
.row.has-action:has(:focus-visible) .item-preview {
  padding-right: 30px;
}

/* 摸不到「移上去」的屏幕：在聊天的 ⋯ 里完成 */
@media (hover: none) {
  .row-action {
    display: none;
  }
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

.done-flag {
  flex: none;
  padding: 0 5px;
  border-radius: var(--radius-pill);
  background: var(--fill-strong);
  color: var(--muted);
  font-size: 11px;
  line-height: 17px;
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
