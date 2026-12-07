import message from "@arco-design/web-vue/es/message";
import { ref } from "vue";

import { useChat } from "@/composables/useChat";
import { onRealtime } from "@/composables/useRealtime";
import { ChatUser } from "@/services/chat";
import {
  answerFriendRequest,
  blockUser,
  fetchBlocked,
  fetchFriendRequests,
  fetchFriends,
  Friend,
  FriendRequest,
  requestFriend,
  saveRemark,
  unblockUser,
  unfriend,
} from "@/services/friend";

/**
 * 好友、待处理的申请、黑名单（整个页面一份）。加载过的列表在好友关系变了（推送 friend）时重新拉。
 */
const friends = ref<Friend[]>([]);
const friendsLoaded = ref(false);
const requests = ref<FriendRequest[]>([]);
const requestsLoaded = ref(false);
const blocked = ref<ChatUser[]>([]);
const blockedLoaded = ref(false);

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const loadFriends = async () => {
  try {
    friends.value = await fetchFriends();
    friendsLoaded.value = true;
  } catch (error) {
    message.error(errorText(error, "好友加载失败"));
  }
};

const loadRequests = async () => {
  try {
    requests.value = await fetchFriendRequests();
    requestsLoaded.value = true;
  } catch (error) {
    message.error(errorText(error, "好友申请加载失败"));
  }
};

const loadBlocked = async () => {
  try {
    blocked.value = await fetchBlocked();
    blockedLoaded.value = true;
  } catch (error) {
    message.error(errorText(error, "黑名单加载失败"));
  }
};

const reloadLoaded = () => {
  if (friendsLoaded.value) void loadFriends();
  if (requestsLoaded.value) void loadRequests();
  if (blockedLoaded.value) void loadBlocked();
};

let subscribed = false;
const subscribe = () => {
  if (subscribed) return;
  subscribed = true;
  onRealtime("friend", reloadLoaded);
  onRealtime("ready", reloadLoaded);
};

/** 申请加好友；对方也申请过我时直接成为好友 */
const addFriend = async (userId: string) => {
  try {
    const result = await requestFriend(userId);
    message.success(result === "friends" ? "已成为好友" : "已申请");
    reloadLoaded();
    return result;
  } catch (error) {
    message.error(errorText(error, "申请失败"));
    return undefined;
  }
};

const answer = async (requestId: string, accept: boolean) => {
  try {
    await answerFriendRequest(requestId, accept);
    requests.value = requests.value.filter((item) => item.id !== requestId);
    if (accept) message.success("已成为好友");
    useChat().refreshUnread();
    reloadLoaded();
    return true;
  } catch (error) {
    message.error(errorText(error, accept ? "通过失败" : "忽略失败"));
    if (requestsLoaded.value) void loadRequests();
    return false;
  }
};

const changeRemark = async (userId: string, remark: string) => {
  try {
    await saveRemark(userId, remark);
    const friend = friends.value.find((item) => item.userId === userId);
    if (friend) friend.remark = remark.trim();
    return true;
  } catch (error) {
    message.error(errorText(error, "备注保存失败"));
    return false;
  }
};

const removeFriend = async (userId: string) => {
  try {
    await unfriend(userId);
    friends.value = friends.value.filter((item) => item.userId !== userId);
    return true;
  } catch (error) {
    message.error(errorText(error, "删除失败"));
    return false;
  }
};

const block = async (userId: string) => {
  try {
    await blockUser(userId);
    friends.value = friends.value.filter((item) => item.userId !== userId);
    return true;
  } catch (error) {
    message.error(errorText(error, "拉黑失败"));
    return false;
  }
};

const unblock = async (userId: string) => {
  try {
    await unblockUser(userId);
    blocked.value = blocked.value.filter((item) => item.id !== userId);
    return true;
  } catch (error) {
    message.error(errorText(error, "移出黑名单失败"));
    return false;
  }
};

/** 退出登录时清空 */
export function resetFriends() {
  friends.value = [];
  friendsLoaded.value = false;
  requests.value = [];
  requestsLoaded.value = false;
  blocked.value = [];
  blockedLoaded.value = false;
}

export function useFriends() {
  subscribe();
  return {
    friends,
    friendsLoaded,
    requests,
    requestsLoaded,
    blocked,
    blockedLoaded,
    loadFriends,
    loadRequests,
    loadBlocked,
    addFriend,
    answer,
    changeRemark,
    removeFriend,
    block,
    unblock,
  };
}
