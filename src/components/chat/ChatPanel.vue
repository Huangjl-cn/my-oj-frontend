<template>
  <div class="chat-panel" @dragover="onDragOver" @drop="onDrop">
    <header class="chat-head">
      <UserCardPopover
        v-if="conversation.peer"
        class="who"
        :user-id="conversation.peer.id"
      >
        <UserAvatar
          :avatar="conversation.peer.userAvatar"
          :name="name"
          :size="32"
        />
        <strong :title="name">{{ name }}</strong>
      </UserCardPopover>
      <div v-else class="who">
        <UserAvatar :name="name" :size="32" />
        <strong :title="name">{{ name }}</strong>
      </div>
      <PresenceText :user-id="peerId" />
      <span v-if="stateLabel" class="state-tag">{{ stateLabel }}</span>
      <div class="head-end">
        <button
          v-if="canAddFriend"
          class="btn sm"
          type="button"
          :disabled="conversation.requestSent || adding"
          @click="addFriend"
        >
          <AppIcon
            :name="conversation.requestSent ? 'check' : 'user-plus'"
            :size="15"
          />
          {{ conversation.requestSent ? "已申请" : "加好友" }}
        </button>
        <button
          :class="['icon-btn', { on: sharedOpen }]"
          type="button"
          data-tip="分享过的"
          aria-label="分享过的"
          :aria-pressed="sharedOpen"
          @click="toggleShared"
        >
          <AppIcon name="files" :size="18" />
        </button>
        <div ref="menuRoot" class="menu-wrap">
          <button
            :class="['icon-btn', { on: menuOpen }]"
            type="button"
            data-tip="更多"
            aria-label="更多"
            :aria-expanded="menuOpen"
            @click="menuOpen = !menuOpen"
          >
            <AppIcon name="more" :size="18" />
          </button>
          <div v-if="menuOpen" class="menu" role="menu">
            <router-link
              v-if="peerId"
              class="menu-item"
              :to="`/u/${peerId}`"
              role="menuitem"
              @click="menuOpen = false"
            >
              <AppIcon name="user" :size="16" />
              主页
            </router-link>
            <button
              class="menu-item"
              type="button"
              role="menuitem"
              @click="choose(togglePin)"
            >
              <AppIcon name="pin" :size="16" />
              {{ conversation.pinned ? "取消置顶" : "置顶" }}
            </button>
            <button
              class="menu-item"
              type="button"
              role="menuitem"
              @click="choose(toggleMute)"
            >
              <AppIcon name="bell-off" :size="16" />
              {{ conversation.muted ? "取消免打扰" : "免打扰" }}
            </button>
            <button
              class="menu-item"
              type="button"
              role="menuitem"
              @click="choose(toggleDone)"
            >
              <AppIcon
                :name="conversation.done ? 'undo' : 'check'"
                :size="16"
              />
              {{ conversation.done ? "移回消息" : "完成" }}
            </button>
            <button
              v-if="conversation.state === 'friend'"
              class="menu-item"
              type="button"
              role="menuitem"
              @click="choose(openRemark)"
            >
              <AppIcon name="edit" :size="16" />
              改备注
            </button>
            <hr />
            <button
              v-if="conversation.state === 'friend'"
              class="menu-item danger"
              type="button"
              role="menuitem"
              @click="choose(() => (confirming = 'unfriend'))"
            >
              <AppIcon name="user" :size="16" />
              删除好友
            </button>
            <button
              v-if="conversation.state === 'blocked'"
              class="menu-item"
              type="button"
              role="menuitem"
              @click="choose(unblock)"
            >
              <AppIcon name="ban" :size="16" />
              移出黑名单
            </button>
            <button
              v-else-if="conversation.peer"
              class="menu-item danger"
              type="button"
              role="menuitem"
              @click="choose(() => (confirming = 'block'))"
            >
              <AppIcon name="ban" :size="16" />
              拉黑
            </button>
            <button
              v-if="peerId"
              class="menu-item danger"
              type="button"
              role="menuitem"
              @click="choose(reportPeer)"
            >
              <AppIcon name="flag" :size="16" />
              举报
            </button>
            <button
              class="menu-item danger"
              type="button"
              role="menuitem"
              @click="choose(() => (confirming = 'delete'))"
            >
              <AppIcon name="trash" :size="16" />
              删除会话
            </button>
          </div>
        </div>
      </div>
    </header>

    <div v-if="conversation.requestId" class="request-bar">
      <span>想加你为好友</span>
      <button class="btn sm" type="button" @click="answer(false)">忽略</button>
      <button class="btn sm primary" type="button" @click="answer(true)">
        通过
      </button>
    </div>

    <ChatMessages
      :conversation="conversation"
      :me="me"
      :my-avatar="myAvatar"
      :my-name="myName"
      @reedit="(text) => composer?.fill(text)"
      @open-card="openCard"
    />
    <ChatComposer
      ref="composer"
      :conversation="conversation"
      @send="send"
      @add-friend="addFriend"
      @unblock="unblock"
      @attach="picking = true"
      @sticker="(key) => chat.sendSticker(conversation.id, key)"
      @image="(file) => chat.sendImage(conversation.id, file)"
    />

    <!-- 右边：看笔记、提交、题解，或「分享过的」 -->
    <Transition name="side">
      <div v-if="viewing || sharedOpen" class="side">
        <CardViewer
          v-if="viewing"
          :key="`${viewing.type}:${viewing.id}`"
          :card="viewing"
          :from-list="sharedOpen"
          @close="viewing = null"
        />
        <SharedPanel
          v-else
          :conversation="conversation"
          :me="me"
          @close="sharedOpen = false"
          @open-card="openCard"
        />
      </div>
    </Transition>

    <CardPicker
      v-model:visible="picking"
      :state="conversation.state"
      :me="me"
      :sending="sharingCard"
      @pick="sendPicked"
    />
    <ConfirmDialog
      :visible="spoiler !== null"
      title="看题解"
      message="看了就知道答案了"
      icon="bulb"
      confirm-text="看"
      @update:visible="(value) => !value && (spoiler = null)"
      @confirm="showSpoiler"
    />

    <ConfirmDialog
      v-model:visible="remarkOpen"
      title="改备注"
      message="只有你能看到"
      icon="edit"
      confirm-text="保存"
      @confirm="saveRemark"
    >
      <UiInput
        v-model="remarkText"
        :placeholder="conversation.peer?.userName || '备注'"
        aria-label="备注"
        @enter="saveRemark"
      />
    </ConfirmDialog>
    <ConfirmDialog
      :visible="confirming !== ''"
      :title="confirmCopy.title"
      :message="confirmCopy.message"
      :confirm-text="confirmCopy.action"
      tone="danger"
      :icon="confirming === 'block' ? 'ban' : undefined"
      @update:visible="(value) => !value && (confirming = '')"
      @confirm="confirm"
    />
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, defineEmits, defineProps, PropType, ref } from "vue";
import { useRouter } from "vue-router";
import { useStore } from "vuex";

import CardPicker from "@/components/chat/CardPicker.vue";
import CardViewer from "@/components/chat/CardViewer.vue";
import PresenceText from "@/components/chat/PresenceText.vue";
import ChatComposer from "@/components/chat/ChatComposer.vue";
import ChatMessages from "@/components/chat/ChatMessages.vue";
import SharedPanel from "@/components/chat/SharedPanel.vue";
import UserCardPopover from "@/components/chat/UserCardPopover.vue";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { useDismissable } from "@/composables/useDismissable";
import { useFriends } from "@/composables/useFriends";
import { openReport } from "@/composables/useReport";
import { Conversation, conversationName } from "@/services/chat";
import {
  CardType,
  cardRefusal,
  ChatCard,
  findCardLink,
  statsCardLink,
} from "@/services/chatCards";
import { shareTo } from "@/services/share";

const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
  me: { type: String, required: true },
  myAvatar: { type: String, default: "" },
  myName: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "deleted"): void;
}>();

const chat = useChat();
const friends = useFriends();
const composer = ref<InstanceType<typeof ChatComposer> | null>(null);

/** 把图片拖进聊天里：放进输入框上面待发（输入框锁着时不收） */
const draggingFiles = (event: DragEvent) =>
  Boolean(event.dataTransfer?.types.includes("Files"));

const onDragOver = (event: DragEvent) => {
  if (!draggingFiles(event) || !composer.value?.addImages) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
};

const onDrop = (event: DragEvent) => {
  if (!draggingFiles(event) || !composer.value?.addImages) return;
  event.preventDefault();
  composer.value.addImages(Array.from(event.dataTransfer?.files ?? []));
};

const name = computed(() => conversationName(props.conversation));
const peerId = computed(() => props.conversation.peer?.id ?? "");

const stateLabel = computed(() => {
  switch (props.conversation.state) {
    case "friend":
      return "";
    case "blocked":
      return "已拉黑";
    case "gone":
      return "已注销";
    default:
      return "陌生人";
  }
});

const canAddFriend = computed(
  () =>
    Boolean(peerId.value) &&
    !props.conversation.requestId &&
    // 等对方回复时输入框那里已经有「加好友」
    ["open", "request", "new"].includes(props.conversation.state)
);

const refresh = () => chat.refreshConversation(props.conversation.id);

// ===== 发卡片：「+」挑的，或者一条只有一个站内链接的消息 =====

const router = useRouter();
const store = useStore();
const myId = computed(() => {
  const id = store.state.user.loginUser?.id;
  return id == null ? null : String(id);
});
const picking = ref(false);
const sharingCard = ref(false);

/** 发一张卡片给对方；成功返回 true，失败时提示原因 */
const sendCard = async (
  type: CardType,
  id: string | null,
  caption = "",
  quiet = false
) => {
  if (!peerId.value) return false;
  sharingCard.value = true;
  try {
    const [result] = await shareTo({
      type,
      id,
      userIds: [peerId.value],
      message: caption,
    });
    if (result?.success && result.message) {
      chat.receive(result.message);
      return true;
    }
    if (!quiet) message.error(result?.error || "发送失败");
  } catch (error) {
    if (!quiet) {
      message.error(error instanceof Error ? error.message : "发送失败");
    }
  } finally {
    sharingCard.value = false;
  }
  return false;
};

const sendPicked = async (value: { type: CardType; id: string | null }) => {
  if (await sendCard(value.type, value.id)) picking.value = false;
};

const send = async (text: string) => {
  const link = findCardLink(text, window.location.origin);
  // 发不成卡片（别人的笔记、对方还不能收……）就照常发文字，不丢这条消息
  if (
    link &&
    !cardRefusal(link.type, props.conversation.state) &&
    (await sendCard(link.type, link.id, link.caption, true))
  ) {
    return;
  }
  void chat.send(props.conversation.id, text);
};

// ===== 点开卡片：题目、题单去原来的页面；笔记、提交、题解在右边看 =====

const viewing = ref<ChatCard | null>(null);
const sharedOpen = ref(false);
const spoiler = ref<ChatCard | null>(null);

const toggleShared = () => {
  viewing.value = null;
  sharedOpen.value = !sharedOpen.value;
};

const openCard = (card: ChatCard) => {
  if (!card.available) return;
  if (card.type === "question") void router.push(`/problem/${card.id}`);
  else if (card.type === "list") void router.push(`/lists/${card.id}`);
  else if (card.type === "solution") spoiler.value = card;
  else if (card.type === "note" || card.type === "submission") {
    viewing.value = card;
  } else if (card.type === "stats") {
    const link = statsCardLink(card, myId.value);
    if (link) void router.push(link);
  }
};

const showSpoiler = () => {
  viewing.value = spoiler.value;
  spoiler.value = null;
};

const adding = ref(false);
const addFriend = async () => {
  if (!peerId.value) return;
  adding.value = true;
  await friends.addFriend(peerId.value);
  adding.value = false;
  await refresh();
};

const answer = async (accept: boolean) => {
  if (await friends.answer(props.conversation.requestId, accept)) {
    await refresh();
  }
};

// ===== 更多菜单 =====

const menuRoot = ref<HTMLElement | null>(null);
const menuOpen = ref(false);
useDismissable(menuRoot, menuOpen);

const choose = (action: () => unknown) => {
  menuOpen.value = false;
  void action();
};

const togglePin = () =>
  chat.setPinned(props.conversation.id, !props.conversation.pinned);
const toggleMute = () =>
  chat.setMuted(props.conversation.id, !props.conversation.muted);
const toggleDone = () =>
  chat.setDone(props.conversation.id, !props.conversation.done);

/** 举报他的昵称、头像、简介（举报某条消息在消息上） */
const reportPeer = () => {
  if (peerId.value) {
    openReport({ kind: "user", userId: peerId.value, name: name.value });
  }
};

const unblock = async () => {
  if (peerId.value && (await friends.unblock(peerId.value))) await refresh();
};

const remarkOpen = ref(false);
const remarkText = ref("");
const openRemark = () => {
  remarkText.value = props.conversation.remark;
  remarkOpen.value = true;
};
const saveRemark = async () => {
  if (!peerId.value) return;
  if (await friends.changeRemark(peerId.value, remarkText.value)) {
    remarkOpen.value = false;
    await refresh();
  }
};

// ===== 删除好友、拉黑、删除会话：先确认 =====

const confirming = ref<"" | "unfriend" | "block" | "delete">("");

const confirmCopy = computed(() => {
  const who = name.value;
  switch (confirming.value) {
    case "unfriend":
      return {
        title: "删除好友",
        message: `和${who}不再是好友，聊天记录还在`,
        action: "删除",
      };
    case "block":
      return {
        title: "拉黑",
        message: `${who}加不了你，也发不了消息`,
        action: "拉黑",
      };
    default:
      return {
        title: "删除会话",
        message: "这段聊天记录会从你这边删掉",
        action: "删除",
      };
  }
});

const confirm = async () => {
  const kind = confirming.value;
  confirming.value = "";
  if (kind === "unfriend" && peerId.value) {
    if (await friends.removeFriend(peerId.value)) await refresh();
  } else if (kind === "block" && peerId.value) {
    if (await friends.block(peerId.value)) await refresh();
  } else if (kind === "delete") {
    try {
      await chat.deleteConversation(props.conversation.id);
      emit("deleted");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "删除失败");
    }
  }
};
</script>

<style scoped>
.chat-panel {
  position: relative;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 盖在聊天右边，宽的屏幕上留出左边的聊天 */
.side {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  width: min(520px, 100%);
  border-left: 1px solid var(--line);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

.side-enter-active,
.side-leave-active {
  transition: transform var(--motion-standard) var(--ease-drawer),
    opacity var(--motion-standard) ease;
}

.side-enter-from,
.side-leave-to {
  transform: translateX(24px);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .side-enter-active,
  .side-leave-active {
    transition: none;
  }
}

/* 和左边列表的标题行一样：面板内 18px 开始、40px 高 */
.chat-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
  margin: 18px 22px 10px;
}

.who {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.who strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 16px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.state-tag {
  flex: none;
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--muted);
  font-size: 12px;
}

.head-end {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.menu-wrap {
  position: relative;
}

.menu {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  right: 0;
  min-width: 160px;
  display: grid;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

.menu hr {
  margin: 4px 6px;
  border: none;
  border-top: 1px solid var(--line);
}

.menu-item {
  display: flex;
  text-decoration: none;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--body);
  font: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}

.menu-item:hover {
  background: var(--fill);
  color: var(--ink);
}

.menu-item.danger {
  color: var(--danger);
}

.request-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 22px 8px;
  padding: 8px 8px 8px 14px;
  border-radius: var(--radius-md);
  background: var(--fill);
  color: var(--body);
  font-size: 13.5px;
}

.request-bar span {
  margin-right: auto;
}
</style>
