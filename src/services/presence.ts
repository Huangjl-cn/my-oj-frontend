import { FriendControllerService } from "../../generated";
import { ChatError } from "@/services/chat";

/**
 * 好友的在线状态（后端 GET /friend/presence 和推送的 presence，说明见后端仓库 docs/frontend/chat.md「在线状态」）。
 * 只有好友、而且两个人都开着「显示在线状态」才有；只说到哪天，不给具体时间。
 */

export type Presence = {
  online: boolean;
  /** 不在线时最近哪天来过：0 今天、1 昨天、N 天前；不知道为 null */
  lastSeenDays: number | null;
};

const days = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : null;
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

/** 列表里的一项；没有可显示的（不在线、也不知道哪天来过）返回 null */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const normalizePresence = (raw: any): Presence | null => {
  if (!raw || raw.online === null || raw.online === undefined) return null;
  const online = Boolean(raw.online);
  const lastSeenDays = online ? null : days(raw.lastSeenDays);
  return online || lastSeenDays !== null ? { online, lastSeenDays } : null;
};

/** 「在线」「今天来过」「昨天来过」「3 天前来过」；没有就是空 */
export const presenceText = (presence: Presence | null | undefined) => {
  if (!presence) return "";
  if (presence.online) return "在线";
  if (presence.lastSeenDays === null) return "";
  if (presence.lastSeenDays === 0) return "今天来过";
  if (presence.lastSeenDays === 1) return "昨天来过";
  return `${presence.lastSeenDays} 天前来过`;
};

export type PresenceChange =
  /** 我在别的标签页改了开关：整个重新拉 */
  | { kind: "reload" }
  /** 这个人的状态，presence 为 null 是看不到了 */
  | { kind: "set"; userId: string; presence: Presence | null };

/** 推送的 presence 要怎么改 */
export const readPresenceEvent = (
  data: unknown,
  me: string
): PresenceChange | null => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = data as any;
  const userId = text(raw?.userId);
  if (!userId) return null;
  if (userId === me) return { kind: "reload" };
  return { kind: "set", userId, presence: normalizePresence(raw) };
};

export const fetchPresence = async (): Promise<Map<string, Presence>> => {
  const response = await FriendControllerService.listFriendPresence();
  if (response.code !== 0) {
    throw new ChatError(response.message || "在线状态加载失败", response.code);
  }
  const result = new Map<string, Presence>();
  for (const raw of response.data ?? []) {
    const presence = normalizePresence(raw);
    if (presence) result.set(text(raw.userId), presence);
  }
  return result;
};
