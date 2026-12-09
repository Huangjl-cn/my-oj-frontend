<template>
  <div :class="['row', { on: active, 'has-action': action }]">
    <button class="item" type="button" @click="emit('open')">
      <span class="avatar-wrap">
        <span class="special-icon"><AppIcon name="bell" :size="18" /></span>
        <span
          v-if="unread"
          class="count corner num"
          :aria-label="`${unread} 条新通知`"
          >{{ badgeText(unread) }}</span
        >
      </span>
      <span class="item-main">
        <span class="item-top">
          <span class="item-name">通知</span>
          <span v-if="doneFlag" class="done-flag">已完成</span>
          <time v-if="latest" class="item-time">{{
            formatListTime(latest.createTime)
          }}</time>
        </span>
        <span class="item-preview">{{ noticePreview(latest) }}</span>
      </span>
    </button>
    <button
      v-if="action"
      class="row-action tip-up tip-end"
      type="button"
      :data-tip="action === 'done' ? '完成' : '移回消息'"
      :aria-label="action === 'done' ? '完成：通知' : '移回消息：通知'"
      @click="emit('action')"
    >
      <AppIcon :name="action === 'done' ? 'check' : 'undo'" :size="17" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { defineEmits, defineProps, PropType } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { badgeText, formatListTime } from "@/services/chat";
import { Notice, noticePreview } from "@/services/notification";

/**
 * 消息列表里的「通知」：和会话一行的样子一样（铃铛、未读数、最新一条的摘要和时间），也能标为完成
 */
defineProps({
  latest: { type: Object as PropType<Notice>, default: undefined },
  unread: { type: Number, default: 0 },
  active: { type: Boolean, default: false },
  action: { type: String as PropType<"done" | "undone" | "">, default: "" },
  doneFlag: { type: Boolean, default: false },
});

const emit = defineEmits<{ (e: "open"): void; (e: "action"): void }>();
</script>

<style scoped>
/* 和 ConversationRow 一样 */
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

.avatar-wrap {
  position: relative;
  flex: none;
  display: grid;
}

.special-icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--fill-strong);
  color: var(--ink);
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

.corner {
  position: absolute;
  top: -4px;
  right: -6px;
  box-shadow: 0 0 0 2px var(--panel);
}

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

@media (hover: none) {
  .row-action {
    display: none;
  }
}
</style>
