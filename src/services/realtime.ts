/**
 * 实时推送通道（后端 GET /api/realtime/stream，SSE）。事件名和后端 RealtimeEvents 一致，
 * 说明见后端仓库 docs/frontend/chat.md。推送只是提醒：收到 ready 后重新拉一遍数据。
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
 * 连接被关掉（不是浏览器自己在重连）后，第 attempt 次重连前等多久：2s、4s、8s… 最多 60s
 */
export const retryDelay = (attempt: number) =>
  Math.min(60_000, 2_000 * 2 ** Math.max(0, attempt));
