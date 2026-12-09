<template>
  <div class="messages-page" :style="{ '--list-width': `${listWidth}px` }">
    <aside class="panel chat-list">
      <header class="list-head">
        <button
          v-if="folder"
          class="back tip-down tip-start"
          type="button"
          data-tip="返回"
          aria-label="返回消息"
          @click="setQuery({ folder: undefined })"
        >
          <AppIcon name="chevron-left" :size="18" />
        </button>
        <h1>{{ FOLDER_TITLES[folder] }}</h1>
        <span class="head-end">
          <button
            v-if="!folder"
            class="icon-btn tip-down tip-end"
            type="button"
            data-tip="已完成"
            aria-label="已完成"
            @click="setQuery({ folder: 'done' })"
          >
            <AppIcon name="check-circle" :size="18" />
          </button>
          <button
            class="icon-btn tip-down tip-end"
            type="button"
            data-tip="找人"
            aria-label="找人"
            @click="finding = true"
          >
            <AppIcon name="user-plus" :size="18" />
          </button>
        </span>
      </header>
      <UiInput
        v-model="keyword"
        class="search"
        icon="search"
        clearable
        placeholder="搜索好友和聊天"
        aria-label="搜索好友和聊天"
      />

      <div class="items">
        <!-- 搜索：好友和聊天分两组 -->
        <template v-if="searching">
          <template v-if="noticeFound">
            <p class="group-label">通知</p>
            <NoticeRow
              :latest="notices.latest.value"
              :unread="notices.unread.value"
              :active="panel === 'notices'"
              :done-flag="notices.done.value"
              @open="openNotices"
            />
          </template>
          <template v-if="foundFriends.length">
            <p class="group-label">好友</p>
            <button
              v-for="friend in foundFriends"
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
          </template>
          <template v-if="foundConversations.length">
            <p class="group-label">聊天</p>
            <ConversationRow
              v-for="conversation in foundConversations"
              :key="conversation.id"
              :conversation="conversation"
              :me="me"
              :active="conversation.id === selectedId && !panel"
              :draft="draftFor(conversation.id)"
              done-flag
              @open="select(conversation.id)"
            />
          </template>
          <p
            v-if="
              !noticeFound && !foundFriends.length && !foundConversations.length
            "
            class="hint"
          >
            没找到
          </p>
        </template>

        <!-- 陌生人消息 -->
        <template v-else-if="folder === 'strangers'">
          <ConversationRow
            v-for="conversation in groups.strangers"
            :key="conversation.id"
            :conversation="conversation"
            :me="me"
            :active="conversation.id === selectedId && !panel"
            :draft="draftFor(conversation.id)"
            action="done"
            @open="select(conversation.id)"
            @action="markDone(conversation.id)"
          />
          <p
            v-if="conversationsLoaded && !groups.strangers.length"
            class="hint"
          >
            没有陌生人消息
          </p>
        </template>

        <!-- 已完成：来了新消息、新通知就回到消息列表 -->
        <template v-else-if="folder === 'done'">
          <NoticeRow
            v-if="notices.done.value && notices.latest.value"
            :latest="notices.latest.value"
            :active="panel === 'notices'"
            action="undone"
            @open="openNotices"
            @action="notices.setDone(false)"
          />
          <ConversationRow
            v-for="conversation in groups.done"
            :key="conversation.id"
            :conversation="conversation"
            :me="me"
            :active="conversation.id === selectedId && !panel"
            :draft="draftFor(conversation.id)"
            action="undone"
            @open="select(conversation.id)"
            @action="chat.setDone(conversation.id, false)"
          />
          <p
            v-if="
              conversationsLoaded &&
              !groups.done.length &&
              !(notices.done.value && notices.latest.value)
            "
            class="hint"
          >
            没有已完成的会话
          </p>
        </template>

        <template v-else>
          <NoticeRow
            v-if="showNoticeRow"
            :latest="notices.latest.value"
            :unread="notices.unread.value"
            :active="panel === 'notices'"
            action="done"
            @open="openNotices"
            @action="markNoticesDone"
          />
          <button
            :class="['item', 'special', { on: panel === 'friends' }]"
            type="button"
            @click="setQuery({ panel: 'friends', c: undefined })"
          >
            <span class="special-icon"
              ><AppIcon name="users" :size="18"
            /></span>
            <span class="item-name">好友</span>
            <span
              v-if="unread.friendRequests"
              class="count num"
              :aria-label="`${unread.friendRequests} 个好友申请`"
              >{{ badgeText(unread.friendRequests) }}</span
            >
          </button>
          <button
            v-if="groups.strangers.length"
            class="item special"
            type="button"
            @click="setQuery({ folder: 'strangers' })"
          >
            <span class="special-icon"
              ><AppIcon name="inbox" :size="18"
            /></span>
            <span class="item-main">
              <span class="item-name">陌生人消息</span>
              <span class="item-preview"
                >{{ groups.strangers.length }} 个人</span
              >
            </span>
            <span v-if="strangerUnread" class="dot" aria-label="有未读" />
          </button>

          <ConversationRow
            v-for="conversation in groups.main"
            :key="conversation.id"
            :conversation="conversation"
            :me="me"
            :active="conversation.id === selectedId && !panel"
            :draft="draftFor(conversation.id)"
            action="done"
            @open="select(conversation.id)"
            @action="markDone(conversation.id)"
          />
          <p v-if="conversationsError" class="hint">
            {{ conversationsError }}
            <button class="link" type="button" @click="loadConversations">
              重试
            </button>
          </p>
          <p
            v-else-if="
              conversationsLoaded && !groups.main.length && !showNoticeRow
            "
            class="hint"
          >
            还没有消息
          </p>
        </template>
      </div>
    </aside>

    <PaneResizer
      class="list-resizer"
      label="调整列表宽度"
      @start="listHandle.start"
      @move="listHandle.move"
      @end="listHandle.end"
      @nudge="listHandle.nudge"
      @reset="listHandle.reset"
    />

    <section class="panel chat-main">
      <FriendsPanel
        v-if="panel === 'friends'"
        @chat="chatWith"
        @find="finding = true"
      />
      <NotificationsPanel v-else-if="panel === 'notices'" />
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
import ConversationRow from "@/components/chat/ConversationRow.vue";
import FindUserDialog from "@/components/chat/FindUserDialog.vue";
import FriendsPanel from "@/components/chat/FriendsPanel.vue";
import NoticeRow from "@/components/chat/NoticeRow.vue";
import NotificationsPanel from "@/components/chat/NotificationsPanel.vue";
import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import PaneResizer from "@/components/problem/PaneResizer.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { useFriends } from "@/composables/useFriends";
import { useListWidth } from "@/composables/useListWidth";
import { useNotifications } from "@/composables/useNotifications";
import {
  badgeText,
  conversationName,
  splitConversations,
} from "@/services/chat";
import { friendName } from "@/services/friend";
import { noticeMatches } from "@/services/notification";

/**
 * 消息（/messages）：左边会话列表，右边聊天、好友或通知。查询参数：
 * c 打开的会话 / u 和某个人聊（打开后换成 c）/ folder=strangers 陌生人消息、done 已完成 /
 * panel=friends 好友、notices 通知。
 * 列表最上面是「通知」「好友」「陌生人消息」；会话和「通知」移上去点 ✓ 收进「已完成」（像飞书），
 * 来了新消息、新通知自动回来；搜索也搜已完成的和陌生人消息
 */
type Folder = "" | "strangers" | "done";

const FOLDER_TITLES: Record<Folder, string> = {
  "": "消息",
  strangers: "陌生人消息",
  done: "已完成",
};

const route = useRoute();
const router = useRouter();
const store = useStore();
const chat = useChat();
const friends = useFriends();
const notices = useNotifications();
const {
  me,
  unread,
  conversations,
  conversationsLoaded,
  conversationsError,
  loadConversations,
} = chat;
const { friends: friendList } = friends;

// 左边列表的宽度：拖中间的竖条调整（像做题页），记在本机
const { width: listWidth, handle: listHandle } = useListWidth(
  "myoj:messages-layout",
  { min: 240, max: 420, initial: 320 }
);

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
const folder = computed<Folder>(() => {
  const value = one(route.query.folder);
  return value === "strangers" || value === "done" ? value : "";
});
const panel = computed(() => {
  const value = one(route.query.panel);
  return value === "friends" || value === "notices" ? value : "";
});

const setQuery = (patch: Record<string, string | undefined>) => {
  const query: LocationQueryRaw = { ...route.query, ...patch };
  for (const key of Object.keys(query)) {
    if (query[key] === undefined || query[key] === "") delete query[key];
  }
  void router.replace({ query });
};

const word = computed(() => keyword.value.trim().toLowerCase());
const searching = computed(() => word.value.length > 0);
const matches = (name: string) => name.toLowerCase().includes(word.value);

const groups = computed(() => splitConversations(conversations.value));
const strangerUnread = computed(() =>
  groups.value.strangers.some((item) => item.unread)
);

/** 有通知、没标为完成（列表还没拉到但有没读的也先显示） */
const showNoticeRow = computed(
  () =>
    !notices.done.value && Boolean(notices.latest.value || notices.unread.value)
);

// 搜索时陌生人消息、已完成的也一起搜；「通知」按两个字或通知里的字找
const foundConversations = computed(() =>
  conversations.value.filter((item) => matches(conversationName(item)))
);
const noticeFound = computed(
  () =>
    Boolean(notices.latest.value || notices.unread.value) &&
    noticeMatches(notices.items.value, word.value)
);
const foundFriends = computed(() =>
  friendList.value.filter((item) => matches(friendName(item)))
);

const selected = computed(() =>
  selectedId.value ? chat.conversationOf(selectedId.value) : undefined
);

const draftFor = (id: string) =>
  id === selectedId.value ? "" : chat.draftOf(id);

const select = (id: string) => setQuery({ c: id, panel: undefined });

const openNotices = () => setQuery({ panel: "notices", c: undefined });

const DONE_TOAST = "已移到「已完成」";

const markDone = async (id: string) => {
  if (await chat.setDone(id, true)) message.success(DONE_TOAST);
};

const markNoticesDone = async () => {
  if (await notices.setDone(true)) message.success(DONE_TOAST);
};

const chatWith = async (userId: string) => {
  try {
    const id = await chat.openWith(userId);
    keyword.value = "";
    setQuery({ c: id, u: undefined, panel: undefined, folder: undefined });
  } catch (error) {
    message.error(error instanceof Error ? error.message : "打不开会话");
    setQuery({ u: undefined });
  }
};

// 陌生人消息都回复完（会话移到了正常列表）就回到消息列表
watch(
  () => groups.value.strangers.length,
  (count) => {
    if (
      folder.value === "strangers" &&
      conversationsLoaded.value &&
      count === 0
    ) {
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

onMounted(() => {
  void loadConversations();
  // 搜索框也搜好友
  void friends.loadFriends();
  // 「通知」那一行要最新一条的摘要
  if (panel.value !== "notices") void notices.load();
  chat.refreshUnread();
});
onBeforeUnmount(() => {
  chat.activeId.value = "";
});
</script>

<style scoped>
/* 列表和右边面板之间的 12px 是拖动条（和做题页一样） */
.messages-page {
  height: 100%;
  display: grid;
  grid-template-columns: var(--list-width, 320px) 12px minmax(0, 1fr);
  padding: var(--page-top) var(--page-right) var(--page-bottom) 0;
  animation: page-enter var(--motion-standard) var(--ease-out);
}

.chat-list {
  min-width: 0;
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

.head-end {
  margin-left: auto;
  display: flex;
  gap: 2px;
}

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

.group-label {
  margin: 8px 10px 4px;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 600;
}

.group-label:first-child {
  margin-top: 0;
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

.item-main {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 3px;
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

.item-preview {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  min-width: 0;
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
    gap: var(--page-gap);
  }

  .list-resizer {
    display: none;
  }
}

@media (max-width: 720px) {
  .messages-page {
    padding: 8px 8px 4px;
  }
}
</style>
