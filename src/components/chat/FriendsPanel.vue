<template>
  <div class="friends-panel">
    <header class="head">
      <h2>好友</h2>
      <span v-if="friendsLoaded" class="count num">{{ friends.length }}</span>
      <button class="btn sm add" type="button" @click="emit('find')">
        <AppIcon name="user-plus" :size="15" />
        加好友
      </button>
    </header>

    <div class="body">
      <!-- 新朋友：有申请时才出现 -->
      <section v-if="requests.length" class="section">
        <h3>
          新朋友 <span class="num">{{ requests.length }}</span>
        </h3>
        <div v-for="request in requests" :key="request.id" class="row">
          <UserAvatar
            :avatar="request.user.userAvatar"
            :name="request.user.userName"
            :size="40"
          />
          <div class="text">
            <strong>{{ request.user.userName }}</strong>
            <span :title="request.user.userProfile">{{
              request.user.userProfile || "想加你为好友"
            }}</span>
          </div>
          <time class="time">{{ formatListTime(request.createTime) }}</time>
          <div class="actions always">
            <button
              class="btn sm"
              type="button"
              :disabled="busy === request.id"
              @click="answer(request.id, false)"
            >
              忽略
            </button>
            <button
              class="btn sm primary"
              type="button"
              :disabled="busy === request.id"
              @click="answer(request.id, true)"
            >
              通过
            </button>
          </div>
        </div>
      </section>

      <section class="section">
        <h3 v-if="requests.length">全部好友</h3>
        <div
          v-for="friend in friends"
          :key="friend.userId"
          :class="['row', 'friend', { 'menu-open': menuFor === friend.userId }]"
          role="button"
          tabindex="0"
          @click="emit('chat', friend.userId)"
          @keydown.enter.self="emit('chat', friend.userId)"
        >
          <span class="avatar-wrap">
            <UserAvatar
              :avatar="friend.userAvatar"
              :name="friend.userName"
              :size="40"
            />
            <PresenceDot :user-id="friend.userId" />
          </span>
          <div class="text">
            <strong :title="friendName(friend)">{{
              friendName(friend)
            }}</strong>
            <span class="num">
              通过 {{ friend.solvedCount }} 题<template
                v-if="friend.userProfile"
              >
                · {{ friend.userProfile }}</template
              >
            </span>
          </div>
          <div class="actions" @click.stop>
            <button
              class="icon-btn"
              type="button"
              data-tip="发消息"
              aria-label="发消息"
              @click="emit('chat', friend.userId)"
            >
              <AppIcon name="message" :size="17" />
            </button>
            <div class="menu-wrap" data-friend-menu>
              <button
                :class="['icon-btn', { on: menuFor === friend.userId }]"
                type="button"
                data-tip="更多"
                aria-label="更多"
                :aria-expanded="menuFor === friend.userId"
                @click="toggleMenu(friend.userId)"
              >
                <AppIcon name="more" :size="17" />
              </button>
              <div v-if="menuFor === friend.userId" class="menu" role="menu">
                <router-link
                  class="menu-item"
                  :to="`/u/${friend.userId}`"
                  role="menuitem"
                >
                  <AppIcon name="user" :size="16" />
                  主页
                </router-link>
                <button
                  class="menu-item"
                  type="button"
                  role="menuitem"
                  @click="openRemark(friend)"
                >
                  <AppIcon name="edit" :size="16" />
                  改备注
                </button>
                <button
                  class="menu-item danger"
                  type="button"
                  role="menuitem"
                  @click="ask('unfriend', friend)"
                >
                  <AppIcon name="user" :size="16" />
                  删除好友
                </button>
                <button
                  class="menu-item danger"
                  type="button"
                  role="menuitem"
                  @click="ask('block', friend)"
                >
                  <AppIcon name="ban" :size="16" />
                  拉黑
                </button>
              </div>
            </div>
          </div>
        </div>
        <p v-if="friendsLoaded && !friends.length" class="empty">还没有好友</p>
      </section>
    </div>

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
        :placeholder="target?.userName || '备注'"
        aria-label="备注"
        @enter="saveRemark"
      />
    </ConfirmDialog>
    <ConfirmDialog
      :visible="confirming !== ''"
      :title="confirming === 'block' ? '拉黑' : '删除好友'"
      :message="
        confirming === 'block'
          ? `${targetName}加不了你，也发不了消息`
          : `和${targetName}不再是好友，聊天记录还在`
      "
      :confirm-text="confirming === 'block' ? '拉黑' : '删除'"
      tone="danger"
      :icon="confirming === 'block' ? 'ban' : undefined"
      @update:visible="(value) => !value && (confirming = '')"
      @confirm="confirm"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, defineEmits, onBeforeUnmount, onMounted, ref } from "vue";

import PresenceDot from "@/components/chat/PresenceDot.vue";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useFriends } from "@/composables/useFriends";
import { formatListTime } from "@/services/chat";
import { Friend, friendName } from "@/services/friend";

/**
 * 消息页右边的「好友」：上面是新朋友（有申请时），下面是全部好友。点一行和他聊；
 * 悬停出现发消息和 ⋯（改备注、删除好友、拉黑）
 */
const emit = defineEmits<{
  (event: "chat", userId: string): void;
  (event: "find"): void;
}>();

const store = useFriends();
const { friends, friendsLoaded, requests } = store;
const busy = ref("");

onMounted(() => {
  void store.loadFriends();
  void store.loadRequests();
});

const answer = async (requestId: string, accept: boolean) => {
  busy.value = requestId;
  await store.answer(requestId, accept);
  busy.value = "";
};

// ===== 每行的 ⋯ 菜单：同时只开一个，点外面或按 Esc 关掉 =====

const menuFor = ref("");

const onPointerDown = (event: PointerEvent) => {
  const target = event.target as HTMLElement | null;
  if (!target?.closest("[data-friend-menu]")) menuFor.value = "";
};
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") menuFor.value = "";
};
document.addEventListener("pointerdown", onPointerDown, true);
document.addEventListener("keydown", onKeydown);
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onPointerDown, true);
  document.removeEventListener("keydown", onKeydown);
});

const toggleMenu = (userId: string) => {
  menuFor.value = menuFor.value === userId ? "" : userId;
};

// ===== 改备注、删除好友、拉黑 =====

const target = ref<Friend | null>(null);
const targetName = computed(() =>
  target.value ? friendName(target.value) : ""
);

const remarkOpen = ref(false);
const remarkText = ref("");
const openRemark = (friend: Friend) => {
  menuFor.value = "";
  target.value = friend;
  remarkText.value = friend.remark;
  remarkOpen.value = true;
};
const saveRemark = async () => {
  if (!target.value) return;
  if (await store.changeRemark(target.value.userId, remarkText.value)) {
    remarkOpen.value = false;
  }
};

const confirming = ref<"" | "unfriend" | "block">("");
const ask = (kind: "unfriend" | "block", friend: Friend) => {
  menuFor.value = "";
  target.value = friend;
  confirming.value = kind;
};
const confirm = async () => {
  const kind = confirming.value;
  confirming.value = "";
  if (!target.value) return;
  if (kind === "block") await store.block(target.value.userId);
  else if (kind === "unfriend") await store.removeFriend(target.value.userId);
};
</script>

<style scoped>
.friends-panel {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 和左边列表的标题行一样：面板内 18px 开始、40px 高 */
.head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  margin: 18px 22px 10px;
}

h2 {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
}

.count {
  color: var(--faint);
  font-size: 13px;
}

.add {
  margin-left: auto;
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 12px 16px;
}

.section + .section {
  margin-top: 14px;
}

h3 {
  margin: 4px 10px 6px;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 600;
}

.row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 60px;
  padding: 8px 10px;
  border-radius: var(--radius-md);
}

.avatar-wrap {
  position: relative;
  flex: none;
  display: grid;
}

.row.friend {
  cursor: pointer;
}

.row.friend:hover,
.row.friend:focus-visible,
.row.friend.menu-open {
  background: var(--fill);
}

.text {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
}

.text strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.text span {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.time {
  flex: none;
  color: var(--faint);
  font-size: 12px;
}

.actions {
  flex: none;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 好友行的按钮在悬停、键盘聚焦、菜单打开时才出现 */
.row.friend .actions {
  opacity: 0;
  transition: opacity var(--motion-fast) ease;
}

.row.friend:hover .actions,
.row.friend:focus-within .actions,
.row.friend.menu-open .actions {
  opacity: 1;
}

.menu-wrap {
  position: relative;
}

.menu {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  right: 0;
  min-width: 150px;
  display: grid;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel);
  box-shadow: var(--shadow-float);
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

.empty {
  margin: 40px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

@media (hover: none) {
  .row.friend .actions {
    opacity: 1;
  }
}
</style>
