import { readonly, ref } from "vue";

import {
  parseEventData,
  REALTIME_EVENTS,
  REALTIME_PATH,
  RealtimeEventName,
  retryDelay,
} from "@/services/realtime";
import { OpenAPI } from "../../generated";

type Handler = (data: unknown) => void;
type SourceFactory = (url: string) => EventSource;

/**
 * 整个页面一条推送连接（每个标签页各一条）：登录后 start，退出时 stop（App.vue 管）。
 * EventSource 断网时自己重连；连接被关掉（后端重启后返回了错误、或者 503）时这里按 2s、4s… 重连，
 * 标签页回到前台或网络恢复时马上重连。收到 denied（没登录）就停下。
 */
const handlers = new Map<RealtimeEventName, Set<Handler>>();
const status = ref<"idle" | "connecting" | "open">("idle");

let createSource: SourceFactory = (url) =>
  new EventSource(url, { withCredentials: true });
let source: EventSource | null = null;
let wanted = false;
let attempt = 0;
let retryTimer: number | undefined;

const emit = (name: RealtimeEventName, data: unknown) => {
  handlers.get(name)?.forEach((handler) => {
    try {
      handler(data);
    } catch (error) {
      console.error(`realtime ${name} handler failed`, error);
    }
  });
};

const closeSource = () => {
  source?.close();
  source = null;
};

const scheduleRetry = () => {
  closeSource();
  status.value = "connecting";
  window.clearTimeout(retryTimer);
  retryTimer = window.setTimeout(open, retryDelay(attempt));
  attempt += 1;
};

function open() {
  window.clearTimeout(retryTimer);
  if (!wanted || source) return;
  status.value = "connecting";
  const current = createSource(`${OpenAPI.BASE}${REALTIME_PATH}`);
  source = current;
  for (const name of REALTIME_EVENTS) {
    current.addEventListener(name, (event) => {
      if (source !== current) return;
      const data = parseEventData((event as MessageEvent).data ?? "");
      if (name === "denied") {
        stop();
      } else if (name === "ready") {
        attempt = 0;
        status.value = "open";
      }
      emit(name, data);
    });
  }
  current.onerror = () => {
    if (source !== current) return;
    // CONNECTING：浏览器在自己重连；CLOSED：被关掉了，自己排一次重连
    if (current.readyState === EventSource.CLOSED) scheduleRetry();
    else status.value = "connecting";
  };
}

/** 回到前台、网络恢复：连接已经关了就马上重连 */
const reviveSoon = () => {
  if (!wanted || document.visibilityState === "hidden") return;
  if (!source || source.readyState === EventSource.CLOSED) {
    closeSource();
    attempt = 0;
    open();
  }
};

export function start() {
  if (wanted) return;
  wanted = true;
  attempt = 0;
  document.addEventListener("visibilitychange", reviveSoon);
  window.addEventListener("online", reviveSoon);
  open();
}

export function stop() {
  wanted = false;
  window.clearTimeout(retryTimer);
  closeSource();
  status.value = "idle";
  document.removeEventListener("visibilitychange", reviveSoon);
  window.removeEventListener("online", reviveSoon);
}

/** 订阅一个事件，返回取消订阅的函数 */
export function onRealtime(name: RealtimeEventName, handler: Handler) {
  let set = handlers.get(name);
  if (!set) {
    set = new Set();
    handlers.set(name, set);
  }
  set.add(handler);
  return () => set?.delete(handler);
}

export const realtimeStatus = readonly(status);

/** 测试用：换掉 EventSource */
export function setEventSourceFactory(factory: SourceFactory) {
  createSource = factory;
}
