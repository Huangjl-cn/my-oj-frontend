import { ref } from "vue";

import { onRealtime, realtimeStatus } from "@/composables/useRealtime";
import {
  fetchPresence,
  Presence,
  presenceText,
  readPresenceEvent,
} from "@/services/presence";

/**
 * 好友的在线状态（整个页面一份）：推送连上（ready）、好友关系变了（friend）时整个重新拉，
 * 中间的变化按 presence 推送改。不是好友、看不到的人在这里没有，页面什么都不显示。
 */
const states = ref(new Map<string, Presence>());
let me = "";
let loading = 0;

const load = async () => {
  if (!me) return;
  const request = ++loading;
  try {
    const result = await fetchPresence();
    if (request === loading && me) states.value = result;
  } catch {
    // 在线状态只是锦上添花：拉不到就不显示，下次 ready 再拉
  }
};

const onPresence = (data: unknown) => {
  if (!me) return;
  const change = readPresenceEvent(data, me);
  if (!change) return;
  if (change.kind === "reload") {
    void load();
    return;
  }
  const next = new Map(states.value);
  if (change.presence) next.set(change.userId, change.presence);
  else next.delete(change.userId);
  states.value = next;
};

let subscribed = false;
const subscribe = () => {
  if (subscribed) return;
  subscribed = true;
  onRealtime("ready", () => void load());
  onRealtime("friend", () => void load());
  onRealtime("presence", onPresence);
};

/** 登录后（App.vue，在连推送通道之前）；换了账号、通道已经连着时直接拉一次 */
export function initPresence(userId: string) {
  subscribe();
  if (me === userId) return;
  me = userId;
  states.value = new Map();
  if (realtimeStatus.value === "open") void load();
}

/** 退出登录时清空 */
export function resetPresence() {
  me = "";
  loading += 1;
  states.value = new Map();
}

export function usePresence() {
  subscribe();
  const presenceOf = (userId: string | undefined | null) =>
    userId ? states.value.get(String(userId)) ?? null : null;
  return {
    presenceOf,
    isOnline: (userId: string | undefined | null) =>
      Boolean(presenceOf(userId)?.online),
    textOf: (userId: string | undefined | null) =>
      presenceText(presenceOf(userId)),
    /** 改了「显示在线状态」以后 */
    reload: load,
  };
}
