import message from "@arco-design/web-vue/es/message";
import { computed, ref } from "vue";

import { useChat } from "@/composables/useChat";
import { onRealtime } from "@/composables/useRealtime";
import { NotificationVO } from "../../generated";
import {
  fetchNotices,
  markNoticesRead,
  mergeNotices,
  normalizeNotice,
  Notice,
  setNoticesDone,
} from "@/services/notification";

/**
 * 通知（消息页的「通知」）：列表、有没有更早的、标为完成。模块级，整个页面一份。
 * 未读数在 useChat 的 unread.notifications 里（侧栏数字也用它），这里读了、收到新的时改它。
 */

const items = ref<Notice[]>([]);
const hasMore = ref(false);
const loaded = ref(false);
const loading = ref(false);
const error = ref("");
const done = ref(false);
/** 通知面板开着（页面在前台）：新来的直接算读过 */
const viewing = ref(false);

let generation = 0;
let readTimer: number | undefined;
let unsubscribe: Array<() => void> = [];

const chat = useChat();

const visible = () => document.visibilityState === "visible";

const setUnread = (count: number) => {
  chat.unread.value = { ...chat.unread.value, notifications: count };
};

const load = async () => {
  const at = generation;
  loading.value = true;
  try {
    const page = await fetchNotices();
    if (at !== generation) return;
    items.value = page.records;
    hasMore.value = page.hasMore;
    done.value = page.done;
    setUnread(page.unread);
    loaded.value = true;
    error.value = "";
  } catch (cause) {
    if (at === generation) {
      error.value = cause instanceof Error ? cause.message : "通知加载失败";
    }
  } finally {
    if (at === generation) loading.value = false;
  }
};

const loadMore = async () => {
  const last = items.value[items.value.length - 1];
  if (!last || loading.value) return;
  const at = generation;
  loading.value = true;
  try {
    const page = await fetchNotices(last.id);
    if (at !== generation) return;
    items.value = mergeNotices(items.value, page.records);
    hasMore.value = page.hasMore;
  } catch (cause) {
    if (at === generation) {
      message.error(cause instanceof Error ? cause.message : "通知加载失败");
    }
  } finally {
    if (at === generation) loading.value = false;
  }
};

/** 看着通知时把它们全标成已读；列表上的小圆点留到下次打开（知道哪几条是新来的） */
const markRead = () => {
  window.clearTimeout(readTimer);
  readTimer = window.setTimeout(async () => {
    if (!viewing.value || !visible() || !chat.unread.value.notifications) {
      return;
    }
    setUnread(0);
    try {
      await markNoticesRead();
    } catch {
      chat.refreshUnread();
    }
  }, 300);
};

/** 「通知」标为完成（收进「已完成」，同时读完）/ 移回消息列表 */
const setDone = async (value: boolean) => {
  const before = { done: done.value, unread: chat.unread.value.notifications };
  done.value = value;
  if (value) setUnread(0);
  try {
    await setNoticesDone(value);
    return true;
  } catch (cause) {
    done.value = before.done;
    setUnread(before.unread);
    message.error(cause instanceof Error ? cause.message : "设置失败");
    return false;
  }
};

const setViewing = (value: boolean) => {
  viewing.value = value;
  if (value) markRead();
};

const subscribe = () => {
  if (unsubscribe.length) return;
  unsubscribe = [
    onRealtime("ready", () => {
      if (loaded.value) void load().then(markRead);
    }),
    onRealtime("notification", (data) => {
      const notice = normalizeNotice(data as NotificationVO);
      // 来了新通知，「通知」回到消息列表；侧栏的数字在本地加一
      done.value = false;
      setUnread(chat.unread.value.notifications + 1);
      if (notice && loaded.value) {
        items.value = mergeNotices(items.value, [notice]);
      }
      markRead();
    }),
    onRealtime("notification-state", (data) => {
      const state = (data ?? {}) as { done?: unknown; unread?: unknown };
      done.value = state.done === true;
      if (typeof state.unread === "number") setUnread(state.unread);
    }),
  ];
};

/** 登录后调用（换账号也算） */
export function initNotifications() {
  resetNotifications();
  subscribe();
}

/** 退出登录 */
export function resetNotifications() {
  generation += 1;
  window.clearTimeout(readTimer);
  unsubscribe.forEach((off) => off());
  unsubscribe = [];
  items.value = [];
  hasMore.value = false;
  loaded.value = false;
  loading.value = false;
  error.value = "";
  done.value = false;
  viewing.value = false;
}

const unread = computed(() => chat.unread.value.notifications);
const latest = computed(() => items.value[0]);

export function useNotifications() {
  return {
    items,
    hasMore,
    loaded,
    loading,
    error,
    done,
    unread,
    latest,
    load,
    loadMore,
    markRead,
    setDone,
    setViewing,
  };
}
