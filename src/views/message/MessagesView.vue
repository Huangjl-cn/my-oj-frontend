<template>
  <div class="messages-page">
    <aside class="panel chat-list">
      <header class="list-head">
        <button
          v-if="inFolder"
          class="back tip-down tip-start"
          type="button"
          data-tip="返回"
          aria-label="返回消息"
          @click="setQuery({ folder: undefined })"
        >
          <AppIcon name="chevron-left" :size="18" />
        </button>
        <h1>{{ inFolder ? "陌生人消息" : "消息" }}</h1>
        <button
          class="icon-btn find tip-down tip-end"
          type="button"
          data-tip="找人"
          aria-label="找人"
          @click="finding = true"
        >
          <AppIcon name="user-plus" :size="18" />
        </button>
      </header>
      <UiSegmented
        v-if="!inFolder"
        class="tabs"
        :model-value="tab"
        :options="TABS"
        label="消息或好友"
        @update:model-value="
          (value) =>
            setQuery({ tab: value === 'friends' ? 'friends' : undefined })
        "
      />
      <UiInput
        v-model="keyword"
        class="search"
        icon="search"
        clearable
        placeholder="搜名字"
        aria-label="搜名字"
      />

      <div class="items">
        <!-- 好友 -->
        <template v-if="tab === 'friends' && !inFolder">
          <button
            :class="['item', 'special', { on: panel === 'requests' }]"
            type="button"
            @click="setQuery({ panel: 'requests', c: undefined })"
          >
            <span class="special-icon"
              ><AppIcon name="user-plus" :size="18"
            /></span>
            <span class="item-name">新朋友</span>
            <span v-if="unread.friendRequests" class="count num">{{
              badgeText(unread.friendRequests)
            }}</span>
          </button>
          <button
            v-for="friend in shownFriends"
            :key="friend.userId"
            class="item"
            type="button"
            @click="chatWith(friend.userId)"
          >
            <UserAvatar
              :avatar="friend.userAvatar"
              :name="friend.userName"
              :size="40"
            />
            <span class="item-main">
              <span class="item-name" :title="friendName(friend)">{{
                friendName(friend)
              }}</span>
              <span class="item-preview num"
                >通过 {{ friend.solvedCount }} 题</span
              >
            </span>
          </button>
          <p v-if="friendsLoaded && !shownFriends.length" class="hint">
            {{ keyword.trim() ? "没找到" : "还没有好友" }}
          </p>
        </template>

        <!-- 会话 -->
        <template v-else>
          <template v-if="!inFolder && !keyword.trim()">
            <button
              v-if="unread.friendRequests"
              :class="['item', 'special', { on: panel === 'requests' }]"
              type="button"
              @click="setQuery({ panel: 'requests', c: undefined })"
            >
              <span class="special-icon"
                ><AppIcon name="user-plus" :size="18"
              /></span>
              <span class="item-name">新朋友</span>
              <span class="count num">{{
                badgeText(unread.friendRequests)
              }}</span>
            </button>
            <button
              v-if="strangerList.length"
              class="item special"
              type="button"
              @click="setQuery({ folder: 'strangers' })"
            >
              <span class="special-icon"
                ><AppIcon name="inbox" :size="18"
              /></span>
              <span class="item-main">
                <span class="item-name">陌生人消息</span>
                <span class="item-preview">{{ strangerList.length }} 个人</span>
              </span>
              <span v-if="strangerUnread" class="dot" aria-label="有未读" />
            </button>
          </template>

          <button
            v-for="conversation in shownConversations"
            :key="conversation.id"
            :class="['item', { on: conversation.id === selectedId && !panel }]"
            type="button"
            @click="select(conversation.id)"
          >
            <span class="avatar-wrap">
              <UserAvatar
                :avatar="conversation.peer?.userAvatar"
                :name="conversationName(conversation)"
                :size="40"
              />
              <span
                v-if="conversation.unread && !conversation.muted"
                class="count corner num"
                >{{ badgeText(conversation.unread) }}</span
              >
              <span v-else-if="conversation.unread" class="dot corner" />
            </span>
            <span class="item-main">
              <span class="item-top">
                <span
                  class="item-name"
                  :title="conversationName(conversation)"
                  >{{ conversationName(conversation) }}</span
                >
                <AppIcon
                  v-if="conversation.pinned"
                  class="flag"
                  name="pin"
                  :size="12"
                />
                <AppIcon
                  v-if="conversation.muted"
                  class="flag"
                  name="bell-off"
                  :size="12"
                />
                <time class="item-time">{{
                  formatListTime(conversation.lastMessageTime)
                }}</time>
              </span>
              <span class="item-preview">
                <template v-if="draftFor(conversation.id)">
                  <em class="draft">[草稿]</em>
                  {{ draftFor(conversation.id) }}
                </template>
                <template v-else>{{
                  messagePreview(conversation.lastMessage, me)
                }}</template>
              </span>
            </span>
          </button>
          <p v-if="conversationsError" class="hint">
            {{ conversationsError }}
            <button class="link" type="button" @click="loadConversations">
              重试
            </button>
          </p>
          <p
            v-else-if="conversationsLoaded && !shownConversations.length"
            class="hint"
          >
            {{
              keyword.trim()
                ? "没找到"
                : inFolder
                ? "没有陌生人消息"
                : "还没有消息"
            }}
          </p>
        </template>
      </div>
    </aside>

    <section class="panel chat-main">
      <NewFriends v-if="panel === 'requests'" @chat="chatWith" />
      <ChatPanel
        v-else-if="selected"
        :key="selected.id"
        :conversation="selected"
        :me="me"
        :my-avatar="loginUser.userAvatar"
        :my-name="loginUser.userName"
        @deleted="setQuery({ c: undefined })"
      />
      <div v-else class="chat-empty">
        <CompanionAvatar :size="64" />
        <p>{{ selectedId ? "加载中…" : "选一个会话" }}</p>
      </div>
    </section>

    <FindUserDialog v-model:visible="finding" />
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { LocationQueryRaw, useRoute, useRouter } from "vue-router";
import { useStore } from "vuex";

import ChatPanel from "@/components/chat/ChatPanel.vue";
import FindUserDialog from "@/components/chat/FindUserDialog.vue";
import NewFriends from "@/components/chat/NewFriends.vue";
import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { useFriends } from "@/composables/useFriends";
import {
  badgeText,
  conversationName,
  formatListTime,
  messagePreview,
} from "@/services/chat";
import { friendName } from "@/services/friend";

/**
 * 消息（/messages）：左边会话列表（或好友），右边聊天。查询参数：
 * c 打开的会话 / u 和某个人聊（打开后换成 c）/ tab=friends 好友 / folder=strangers 陌生人消息 / panel=requests 新朋友
 */
const TABS = [
  { value: "chats", label: "消息" },
  { value: "friends", label: "好友" },
];

const route = useRoute();
const router = useRouter();
const store = useStore();
const chat = useChat();
const friends = useFriends();
const {
  me,
  unread,
  conversations,
  conversationsLoaded,
  conversationsError,
  loadConversations,
} = chat;
const { friends: friendList, friendsLoaded } = friends;

const loginUser = computed(() => store.state.user.loginUser ?? {});
const keyword = ref("");
const finding = ref(false);

const one = (value: unknown) =>
  typeof value === "string"
    ? value
    : Array.isArray(value)
    ? String(value[0] ?? "")
    : "";

const selectedId = computed(() => one(route.query.c));
const tab = computed(() =>
  one(route.query.tab) === "friends" ? "friends" : "chats"
);
const inFolder = computed(() => one(route.query.folder) === "strangers");
const panel = computed(() =>
  one(route.query.panel) === "requests" ? "requests" : ""
);

const setQuery = (patch: Record<string, string | undefined>) => {
  const query: LocationQueryRaw = { ...route.query, ...patch };
  for (const key of Object.keys(query)) {
    if (query[key] === undefined || query[key] === "") delete query[key];
  }
  void router.replace({ query });
};

const matches = (name: string) => {
  const word = keyword.value.trim().toLowerCase();
  return !word || name.toLowerCase().includes(word);
};

const strangerList = computed(() =>
  conversations.value.filter((item) => item.state === "request")
);
const strangerUnread = computed(() =>
  strangerList.value.some((item) => item.unread)
);

const shownConversations = computed(() => {
  const word = keyword.value.trim();
  // 搜名字时陌生人消息也一起搜
  const list = inFolder.value
    ? strangerList.value
    : word
    ? conversations.value
    : conversations.value.filter((item) => item.state !== "request");
  return list.filter((item) => matches(conversationName(item)));
});

const shownFriends = computed(() =>
  friendList.value.filter((item) => matches(friendName(item)))
);

const selected = computed(() =>
  selectedId.value ? chat.conversationOf(selectedId.value) : undefined
);

const draftFor = (id: string) =>
  id === selectedId.value ? "" : chat.draftOf(id);

const select = (id: string) => setQuery({ c: id, panel: undefined });

const chatWith = async (userId: string) => {
  try {
    const id = await chat.openWith(userId);
    setQuery({
      c: id,
      u: undefined,
      panel: undefined,
      tab: undefined,
      folder: undefined,
    });
  } catch (error) {
    message.error(error instanceof Error ? error.message : "打不开会话");
    setQuery({ u: undefined });
  }
};

// 陌生人消息都回复完（会话移到了正常列表）就回到消息列表
watch(
  () => strangerList.value.length,
  (count) => {
    if (inFolder.value && conversationsLoaded.value && count === 0) {
      setQuery({ folder: undefined });
    }
  }
);

// ?u= 从用户卡片的「发消息」过来
watch(
  () => one(route.query.u),
  (userId) => {
    if (userId) void chatWith(userId);
  },
  { immediate: true }
);

// 打开的会话不在列表里（陌生人刚打开、列表还没加载）就单独取
watch(
  [selectedId, conversationsLoaded],
  ([id, loaded]) => {
    if (id && loaded && !chat.conversationOf(id)) {
      void chat.refreshConversation(id).then((found) => {
        if (!found) setQuery({ c: undefined });
      });
    }
  },
  { immediate: true }
);

// 正在看哪个会话：它的新消息不算未读
watch(
  [selectedId, panel],
  ([id, currentPanel]) => {
    chat.activeId.value = currentPanel ? "" : id;
  },
  { immediate: true }
);

watch(
  tab,
  (value) => {
    if (value === "friends") void friends.loadFriends();
  },
  { immediate: true }
);

onMounted(() => {
  void loadConversations();
  chat.refreshUnread();
});
onBeforeUnmount(() => {
  chat.activeId.value = "";
});
</script>

<style scoped>
.messages-page {
  height: 100%;
  display: grid;
  grid-template-columns: minmax(260px, 320px) minmax(0, 1fr);
  gap: var(--page-gap);
  padding: var(--page-top) var(--page-right) var(--page-bottom) 0;
  animation: page-enter var(--motion-standard) var(--ease-out);
}

.chat-list {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 12px 12px;
}

/* 和右边聊天顶部那一行（40px）一样高，两边的标题在一条线上 */
.list-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 4px 0 2px;
}

.list-head h1 {
  margin: 0;
  color: var(--ink);
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.back {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--muted);
  cursor: pointer;
}

.back:hover {
  background: var(--fill);
  color: var(--ink);
}

.find {
  margin-left: auto;
}

.tabs,
.search {
  margin: 0 4px;
}

.items {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.item:hover {
  background: var(--fill);
}

.item.on {
  background: var(--fill-strong);
}

.special-icon {
  flex: none;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--fill-strong);
  color: var(--ink);
}

.avatar-wrap {
  position: relative;
  flex: none;
  display: grid;
}

.item-main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 3px;
}

.item-top {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.item-name {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  font-weight: 650;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.special > .item-name {
  flex: 1;
}

.flag {
  flex: none;
  color: var(--faint);
}

.item-time {
  flex: none;
  margin-left: auto;
  padding-left: 6px;
  color: var(--faint);
  font-size: 12px;
}

.item-preview {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.draft {
  color: var(--danger);
  font-style: normal;
}

.count {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: var(--radius-pill);
  background: var(--danger);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}

.dot {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--danger);
}

/* 头像右上角的未读 */
.corner {
  position: absolute;
  top: -4px;
  right: -6px;
  box-shadow: 0 0 0 2px var(--panel);
}

.dot.corner {
  top: -1px;
  right: -1px;
}

.hint {
  margin: 12px;
  color: var(--faint);
  font-size: 13px;
  line-height: 1.6;
}

.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--ink);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.chat-main {
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chat-empty {
  flex: 1;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  color: var(--faint);
  font-size: 13px;
  --mascot-fill: var(--panel);
}

.chat-empty p {
  margin: 0;
}

@media (max-width: 900px) {
  .messages-page {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 38%) minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .messages-page {
    padding: 8px 8px 4px;
  }
}
</style>
