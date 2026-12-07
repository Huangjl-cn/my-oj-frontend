import {
  FriendControllerService,
  UserControllerService,
} from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import { ChatError, ChatUser, normalizeChatUser } from "@/services/chat";

/**
 * 好友（后端 /friend/*、/user/card，说明见后端仓库 docs/frontend/chat.md）
 */

export type Friend = {
  userId: string;
  userName: string;
  userAvatar: string;
  userProfile: string;
  remark: string;
  solvedCount: number;
};

export type FriendRequest = {
  id: string;
  user: ChatUser;
  createTime: string;
};

export type UserCard = {
  id: string;
  userName: string;
  userAvatar: string;
  userProfile: string;
  userRole: string;
  solvedCount: number;
  self: boolean;
  friend: boolean;
  remark: string;
  blocked: boolean;
  requestSent: boolean;
  /** 他发给我的、待处理的申请 */
  requestId: string;
};

type Response<T> = { code?: number; data?: T; message?: string };

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) {
    throw new ChatError(response.message || fallback, response.code);
  }
  return response.data as T;
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

export const friendName = (friend: Pick<Friend, "remark" | "userName">) =>
  friend.remark || friend.userName || "未设置昵称";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const normalizeCard = (raw: any): UserCard => ({
  id: text(raw?.id),
  userName: text(raw?.userName) || "未设置昵称",
  userAvatar: text(raw?.userAvatar),
  userProfile: text(raw?.userProfile),
  userRole: text(raw?.userRole),
  solvedCount: Math.max(0, Number(raw?.solvedCount) || 0),
  self: Boolean(raw?.self),
  friend: Boolean(raw?.friend),
  remark: text(raw?.remark),
  blocked: Boolean(raw?.blocked),
  requestSent: Boolean(raw?.requestSent),
  requestId: text(raw?.requestId),
});

const target = (userId: ApiId) => ({ userId: toGeneratedApiId(userId) });

export const fetchFriends = async (): Promise<Friend[]> =>
  (
    unwrap(await FriendControllerService.listFriends(), "好友加载失败") ?? []
  ).map((raw) => ({
    userId: text(raw.userId),
    userName: text(raw.userName) || "未设置昵称",
    userAvatar: text(raw.userAvatar),
    userProfile: text(raw.userProfile),
    remark: text(raw.remark),
    solvedCount: Math.max(0, Number(raw.solvedCount) || 0),
  }));

export const fetchFriendRequests = async (): Promise<FriendRequest[]> =>
  (
    unwrap(
      await FriendControllerService.listFriendRequests(),
      "好友申请加载失败"
    ) ?? []
  ).flatMap((raw) => {
    const user = normalizeChatUser(raw.user);
    return user
      ? [{ id: text(raw.id), user, createTime: text(raw.createTime) }]
      : [];
  });

/** 返回 friends 表示对方也申请过我，已经直接成为好友 */
export const requestFriend = async (userId: ApiId) =>
  unwrap(
    await FriendControllerService.sendFriendRequest(target(userId)),
    "申请失败"
  ) === "friends"
    ? "friends"
    : "sent";

export const answerFriendRequest = async (requestId: ApiId, accept: boolean) =>
  unwrap(
    await FriendControllerService.handleFriendRequest({
      requestId: toGeneratedApiId(requestId),
      accept,
    }),
    accept ? "通过失败" : "忽略失败"
  );

export const saveRemark = async (userId: ApiId, remark: string) =>
  unwrap(
    await FriendControllerService.setFriendRemark({
      ...target(userId),
      remark,
    }),
    "备注保存失败"
  );

export const unfriend = async (userId: ApiId) =>
  unwrap(
    await FriendControllerService.deleteFriend(target(userId)),
    "删除失败"
  );

export const blockUser = async (userId: ApiId) =>
  unwrap(await FriendControllerService.blockUser(target(userId)), "拉黑失败");

export const unblockUser = async (userId: ApiId) =>
  unwrap(
    await FriendControllerService.unblockUser(target(userId)),
    "移出黑名单失败"
  );

export const fetchBlocked = async (): Promise<ChatUser[]> =>
  (
    unwrap(
      await FriendControllerService.listBlockedUsers(),
      "黑名单加载失败"
    ) ?? []
  ).flatMap((raw) => {
    const user = normalizeChatUser(raw);
    return user ? [user] : [];
  });

/** 按完整账号找人；没找到是 null */
export const searchByAccount = async (account: string) => {
  const data = unwrap(
    await FriendControllerService.searchUserByAccount(account.trim()),
    "查找失败"
  );
  return data ? normalizeCard(data) : null;
};

export const fetchUserCard = async (userId: ApiId) =>
  normalizeCard(
    unwrap(
      await UserControllerService.getUserCard(toGeneratedApiId(userId)),
      "用户加载失败"
    )
  );
