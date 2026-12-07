import { ChatControllerService, ShareControllerService } from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import {
  ChatError,
  ChatMessage,
  Conversation,
  conversationName,
  normalizeMessage,
} from "@/services/chat";
import { CardType, cardRefusal } from "@/services/chatCards";
import { Friend, friendName } from "@/services/friend";

/**
 * 分享（后端 /share/*、/chat/shared）：发给几个人、收回、分享给了谁、会话里分享过的，以及「发给谁」的候选人
 */

type Response<T> = { code?: number; data?: T; message?: string };

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) {
    throw new ChatError(response.message || fallback, response.code);
  }
  return response.data as T;
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

export type ShareResult = {
  userId: string;
  success: boolean;
  error: string;
  message: ChatMessage | null;
};

/** 一次最多发给几个人（和后端一样） */
export const SHARE_MAX_TARGETS = 20;

export const shareTo = async (options: {
  type: CardType;
  id?: ApiId | null;
  userIds: ApiId[];
  message?: string;
}): Promise<ShareResult[]> =>
  (
    unwrap(
      await ShareControllerService.sendShare({
        type: options.type,
        id: options.id == null ? undefined : toGeneratedApiId(options.id),
        userIds: options.userIds.map(toGeneratedApiId),
        message: options.message?.trim() || undefined,
      }),
      "分享失败"
    ) ?? []
  ).map((result) => ({
    userId: text(result.userId),
    success: result.success === true,
    error: text(result.error),
    message: result.message ? normalizeMessage(result.message) : null,
  }));

export type ShareRecipient = {
  userId: string;
  userName: string;
  userAvatar: string;
  remark: string;
  shareTime: string;
};

export const loadRecipients = async (type: "note" | "list", id: ApiId) =>
  (
    unwrap(
      await ShareControllerService.listShareRecipients(
        type,
        toGeneratedApiId(id)
      ),
      "没加载出来"
    ) ?? []
  ).map(
    (item): ShareRecipient => ({
      userId: text(item.userId),
      userName: text(item.userName) || "未设置昵称",
      userAvatar: text(item.userAvatar),
      remark: text(item.remark),
      shareTime: text(item.shareTime),
    })
  );

export const revokeShare = async (
  type: "note" | "list",
  id: ApiId,
  userId: ApiId
) =>
  unwrap(
    await ShareControllerService.revokeShare({
      type,
      id: toGeneratedApiId(id),
      userId: toGeneratedApiId(userId),
    }),
    "收回失败"
  );

/** 会话里分享过的卡片，新的在前；type 为空是全部 */
export const loadSharedInChat = async (
  conversationId: ApiId,
  options: { type?: CardType | ""; beforeId?: string; limit?: number } = {}
) =>
  (
    unwrap(
      await ChatControllerService.listChatShared(
        toGeneratedApiId(conversationId),
        options.type || undefined,
        options.beforeId ? toGeneratedApiId(options.beforeId) : undefined,
        options.limit
      ),
      "没加载出来"
    ) ?? []
  ).map(normalizeMessage);

// ===== 发给谁 =====

export type ShareCandidate = {
  userId: string;
  name: string;
  avatar: string;
  /** 好友，或者聊过的陌生人 */
  friend: boolean;
  /** 发不了的原因（发得了为空） */
  refusal: string;
};

/**
 * 候选人：最近聊过的在前（会话列表的顺序），再是其余好友（按名字）。不是好友的只要聊起来了也能发公开内容；
 * 发不了的也列出来，带原因
 */
export const shareCandidates = (
  type: CardType,
  conversations: Conversation[],
  friends: Friend[]
): ShareCandidate[] => {
  const friendIds = new Set(friends.map((friend) => friend.userId));
  const seen = new Set<string>();
  const result: ShareCandidate[] = [];
  for (const conversation of conversations) {
    const peer = conversation.peer;
    if (!peer || seen.has(peer.id)) continue;
    if (conversation.state === "gone") continue;
    seen.add(peer.id);
    const friend = friendIds.has(peer.id) || conversation.state === "friend";
    result.push({
      userId: peer.id,
      name: conversationName(conversation),
      avatar: peer.userAvatar,
      friend,
      refusal: cardRefusal(type, friend ? "friend" : conversation.state),
    });
  }
  const rest = friends
    .filter((friend) => !seen.has(friend.userId))
    .sort((a, b) => friendName(a).localeCompare(friendName(b), "zh-CN"));
  for (const friend of rest) {
    result.push({
      userId: friend.userId,
      name: friendName(friend),
      avatar: friend.userAvatar,
      friend: true,
      refusal: "",
    });
  }
  return result;
};
