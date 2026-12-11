/**
 * 实时推送通道（后端 GET /api/realtime/stream，SSE）。事件名和后端 RealtimeEvents 一致，
 * 说明见后端仓库 docs/frontend/chat.md。推送只是提醒：收到 ready 后重新拉一遍数据
 * （ready 说 resumed 时没漏事件，不用拉）。
 */
export const REALTIME_EVENTS = [
  "ready",
  "denied",
  "message",
  "recall",
  "reaction",
  "read",
  "conversation",
  "friend",
  "presence",
  "notification",
  "notification-state",
  "judge",
] as const;

export type RealtimeEventName = (typeof REALTIME_EVENTS)[number];

export const REALTIME_PATH = "/realtime/stream";

/** 事件的 data 是 JSON；不是 JSON 的（ready 的 ok、denied 的错误码）原样返回 */
export const parseEventData = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
};

/**
 * 连接被关掉（不是浏览器自己在重连）后，第 attempt 次重连前等多久：上限 2s、4s、8s… 最多 60s，
 * 在上限的一半到上限之间随机取。后端重启时所有页面同时断开，不随机就会一起重连、一起补拉
 */
export const retryDelay = (
  attempt: number,
  random: () => number = Math.random
) => {
  const cap = Math.min(60_000, 2_000 * 2 ** Math.max(0, attempt));
  return Math.round(cap / 2 + (random() * cap) / 2);
};

/** 重连后要补拉时，最多推迟多久（随机）：发版后一起连上的页面错开补拉 */
export const READY_SPREAD_MS = 5_000;

/** ready 的 data：{resumed: true} 表示上一条连接之后的事件一个都没漏（旧后端发的是 ok） */
export const isResumed = (data: unknown) =>
  typeof data === "object" &&
  data !== null &&
  (data as { resumed?: unknown }).resumed === true;

/** 重连的地址：带上收到的最后一个事件 id，后端据此判断漏没漏 */
export const streamUrl = (base: string, lastEventId: string) =>
  lastEventId
    ? `${base}${REALTIME_PATH}?lastEventId=${encodeURIComponent(lastEventId)}`
    : `${base}${REALTIME_PATH}`;
