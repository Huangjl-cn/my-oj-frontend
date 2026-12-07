<template>
  <div class="chat-panel">
    <header class="chat-head">
      <UserAvatar
        :avatar="conversation.peer?.userAvatar"
        :name="name"
        :size="32"
      />
      <div class="who">
        <strong :title="name">{{ name }}</strong>
        <span v-if="stateLabel" class="state-tag">{{ stateLabel }}</span>
      </div>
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
    />
    <ChatComposer
      ref="composer"
      :conversation="conversation"
      @send="send"
      @add-friend="addFriend"
      @unblock="unblock"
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

import ChatComposer from "@/components/chat/ChatComposer.vue";
import ChatMessages from "@/components/chat/ChatMessages.vue";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { useDismissable } from "@/composables/useDismissable";
import { useFriends } from "@/composables/useFriends";
import { Conversation, conversationName } from "@/services/chat";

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

const send = (text: string) => void chat.send(props.conversation.id, text);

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
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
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
  gap: 8px;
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
