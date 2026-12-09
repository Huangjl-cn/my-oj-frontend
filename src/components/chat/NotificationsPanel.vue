<template>
  <div class="notices-panel">
    <header class="head">
      <h2>通知</h2>
      <button
        v-if="items.length"
        class="icon-btn done-btn tip-down tip-end"
        type="button"
        :data-tip="done ? '移回消息' : '完成'"
        :aria-label="done ? '移回消息' : '完成'"
        @click="setDone(!done)"
      >
        <AppIcon :name="done ? 'undo' : 'check'" :size="18" />
      </button>
    </header>

    <div class="body">
      <p v-if="error && !items.length" class="hint">
        {{ error }}
        <button class="link" type="button" @click="reload">重试</button>
      </p>
      <p v-else-if="loaded && !items.length" class="hint">还没有通知</p>

      <component
        :is="noticeLink(notice) ? RouterLink : 'div'"
        v-for="notice in items"
        :key="notice.id"
        :class="['notice', { linked: noticeLink(notice) }]"
        v-bind="noticeLink(notice) ? { to: noticeLink(notice) } : {}"
      >
        <span class="icon">
          <AppIcon :name="TYPE_ICONS[notice.type]" :size="18" />
        </span>
        <span class="main">
          <span class="top">
            <span v-if="!notice.read" class="dot" aria-label="新通知" />
            <span class="kind">{{ describeNotice(notice).kind }}</span>
            <span :class="['outcome', describeNotice(notice).tone]">{{
              describeNotice(notice).outcome
            }}</span>
            <time class="time">{{ formatListTime(notice.createTime) }}</time>
          </span>
          <span class="subject">{{ describeNotice(notice).subject }}</span>
          <span v-if="describeNotice(notice).note" class="note">{{
            describeNotice(notice).note
          }}</span>
        </span>
      </component>

      <button
        v-if="hasMore"
        class="btn sm more"
        type="button"
        :disabled="loading"
        @click="loadMore"
      >
        {{ loading ? "加载中…" : "更早的通知" }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { RouterLink } from "vue-router";

import AppIcon from "@/components/ui/AppIcon.vue";
import { AppIconName } from "@/components/ui/icons";
import { useNotifications } from "@/composables/useNotifications";
import { formatListTime } from "@/services/chat";
import {
  describeNotice,
  noticeLink,
  NoticeType,
} from "@/services/notification";

/**
 * 消息页右边的通知（?panel=notices）：举报、题目反馈、题目审核的结果，新的在前；
 * 打开时全部标为已读，这次打开前没读的留着小圆点。反馈、审核点开去那道题。
 * 右上角的 ✓ 和列表里移上去的一样（摸不到「移上去」的屏幕靠它）
 */
const TYPE_ICONS: Record<NoticeType, AppIconName> = {
  feedback: "message-alert",
  report: "flag",
  review: "pen-square",
};

const {
  items,
  hasMore,
  loaded,
  loading,
  error,
  done,
  load,
  loadMore,
  setDone,
  setViewing,
} = useNotifications();

const reload = () => void load().then(() => setViewing(true));

const onVisibility = () => {
  if (document.visibilityState === "visible") setViewing(true);
};

onMounted(() => {
  reload();
  document.addEventListener("visibilitychange", onVisibility);
});
onBeforeUnmount(() => {
  setViewing(false);
  document.removeEventListener("visibilitychange", onVisibility);
});
</script>

<style scoped>
.notices-panel {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 和左边列表的标题行一样：面板内 18px 开始、40px 高 */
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

.done-btn {
  margin-left: auto;
}

.body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  padding: 0 12px 16px;
}

.notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 10px;
  border-radius: var(--radius-md);
  color: inherit;
  text-decoration: none;
}

.notice.linked {
  cursor: pointer;
}

.notice.linked:hover,
.notice.linked:focus-visible {
  background: var(--fill);
}

.icon {
  flex: none;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--fill-strong);
  color: var(--ink);
}

.main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 4px;
}

.top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--danger);
}

.kind {
  color: var(--ink);
  font-size: 14px;
  font-weight: 650;
  white-space: nowrap;
}

.outcome {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.outcome.success {
  color: var(--success);
}

.outcome.danger {
  color: var(--danger);
}

.outcome.muted {
  color: var(--muted);
}

.time {
  flex: none;
  margin-left: auto;
  padding-left: 8px;
  color: var(--faint);
  font-size: 12px;
}

.subject {
  overflow: hidden;
  color: var(--body);
  font-size: 13px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 管理员的回复、没通过的理由：左边一条竖线 */
.note {
  padding-left: 10px;
  border-left: 2px solid var(--line-strong);
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.more {
  align-self: center;
  margin-top: 8px;
}

.hint {
  margin: 12px;
  color: var(--faint);
  font-size: 13px;
  line-height: 1.6;
}

.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--ink);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}
</style>
