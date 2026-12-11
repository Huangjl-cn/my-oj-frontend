import { readonly, ref } from "vue";

import {
  isResumed,
  parseEventData,
  READY_SPREAD_MS,
  REALTIME_EVENTS,
  RealtimeEventName,
  retryDelay,
  streamUrl,
} from "@/services/realtime";
import { OpenAPI } from "../../generated";

type Handler = (data: unknown) => void;
type SourceFactory = (url: string) => EventSource;

/**
 * 整个页面一条推送连接（每个标签页各一条）：登录后 start，退出时 stop（App.vue 管）。
 * EventSource 断网时自己重连（带着 Last-Event-ID）；连接被关掉（后端重启后返回了错误、或者 503）时这里
 * 按 2s、4s… 重连（随机错开），带上收到的最后一个事件 id，标签页回到前台或网络恢复时马上重连。收到 denied（没登录）就停下。
 * ready：第一次连上马上发给订阅的人（它们去拉数据）；之后的重连，后端说没漏事件（resumed）就不发，
 * 漏了就推迟 0～5 秒随机再发，免得发版后所有页面同一秒补拉。
 */
const handlers = new Map<RealtimeEventName, Set<Handler>>();
const status = ref<"idle" | "connecting" | "open">("idle");

let createSource: SourceFactory = (url) =>
  new EventSource(url, { withCredentials: true });
let source: EventSource | null = null;
let wanted = false;
let attempt = 0;
let retryTimer: number | undefined;
/** 收到的最后一个事件 id（后端是「启动标识-序号」） */
let lastEventId = "";
/** 这次 start 以来连上过没有：第一次的 ready 不推迟 */
let connectedOnce = false;
let readyTimer: number | undefined;
let random: () => number = Math.random;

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
  retryTimer = window.setTimeout(open, retryDelay(attempt, random));
  attempt += 1;
};

function open() {
  window.clearTimeout(retryTimer);
  if (!wanted || source) return;
  status.value = "connecting";
  const current = createSource(streamUrl(OpenAPI.BASE, lastEventId));
  source = current;
  for (const name of REALTIME_EVENTS) {
    current.addEventListener(name, (event) => {
      if (source !== current) return;
      const message = event as MessageEvent;
      if (message.lastEventId) lastEventId = message.lastEventId;
      const data = parseEventData(message.data ?? "");
      if (name === "denied") {
        stop();
      } else if (name === "ready") {
        attempt = 0;
        status.value = "open";
        onReady(data);
        return;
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

function onReady(data: unknown) {
  window.clearTimeout(readyTimer);
  if (!connectedOnce) {
    connectedOnce = true;
    emit("ready", data);
    return;
  }
  if (isResumed(data)) return;
  readyTimer = window.setTimeout(() => {
    if (wanted) emit("ready", data);
  }, Math.round(random() * READY_SPREAD_MS));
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
  connectedOnce = false;
  lastEventId = "";
  document.addEventListener("visibilitychange", reviveSoon);
  window.addEventListener("online", reviveSoon);
  open();
}

export function stop() {
  wanted = false;
  window.clearTimeout(retryTimer);
  window.clearTimeout(readyTimer);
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

/** 测试用：换掉随机数（重连和补拉的错开时间） */
export function setRandom(value: () => number) {
  random = value;
}
