<template>
  <div ref="root" class="share-menu">
    <button
      :class="['icon-btn', tipClass, { on: open }]"
      type="button"
      :data-tip="
        recipients.length ? `已分享给 ${recipients.length} 人` : '发给好友'
      "
      aria-label="分享"
      :aria-expanded="open"
      @click="toggle"
    >
      <AppIcon name="share" :size="17" />
      <span v-if="recipients.length" class="badge num">{{
        recipients.length
      }}</span>
    </button>
    <div v-if="open" class="popover" role="dialog" aria-label="分享">
      <button class="btn sm primary send" type="button" @click="share">
        <AppIcon name="send" :size="14" />
        发给好友
      </button>
      <template v-if="recipients.length">
        <p class="label">已分享给</p>
        <div v-for="person in recipients" :key="person.userId" class="person">
          <UserAvatar
            :avatar="person.userAvatar"
            :name="person.userName"
            :size="26"
          />
          <span class="name" :title="person.remark || person.userName">{{
            person.remark || person.userName
          }}</span>
          <button
            class="link"
            type="button"
            :disabled="busy === person.userId"
            @click="revoke(person.userId)"
          >
            收回
          </button>
        </div>
      </template>
      <p v-else-if="loaded" class="label">还没分享给谁</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { defineProps, onMounted, PropType, ref, watch } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useDismissable } from "@/composables/useDismissable";
import { useShare } from "@/composables/useShare";
import { loadRecipients, revokeShare, ShareRecipient } from "@/services/share";

/**
 * 笔记、题单的分享按钮：发给好友，看分享给了谁，收回（对方就看不了了）
 */
const props = defineProps({
  type: { type: String as PropType<"note" | "list">, required: true },
  id: { type: String, required: true },
  title: { type: String, required: true },
  tipClass: { type: String, default: "tip-down tip-end" },
});

const { openShare, sentCount } = useShare();
const root = ref<HTMLElement | null>(null);
const open = ref(false);
useDismissable(root, open);

const recipients = ref<ShareRecipient[]>([]);
const loaded = ref(false);
const busy = ref("");

const load = async () => {
  try {
    recipients.value = await loadRecipients(props.type, props.id);
    loaded.value = true;
  } catch {
    // 列表加载不出来不影响分享
  }
};

const toggle = () => {
  open.value = !open.value;
  if (open.value) void load();
};

const share = () => {
  open.value = false;
  openShare({ type: props.type, id: props.id, title: props.title });
};

const revoke = async (userId: string) => {
  busy.value = userId;
  try {
    await revokeShare(props.type, props.id, userId);
    recipients.value = recipients.value.filter(
      (person) => person.userId !== userId
    );
    message.success("已收回");
  } catch (error) {
    message.error(error instanceof Error ? error.message : "收回失败");
  } finally {
    busy.value = "";
  }
};

onMounted(load);
watch(
  () => props.id,
  () => {
    recipients.value = [];
    loaded.value = false;
    void load();
  }
);
watch(sentCount, () => void load());
</script>

<style scoped>
.share-menu {
  position: relative;
}

.icon-btn {
  position: relative;
}

.badge {
  position: absolute;
  top: 2px;
  right: 1px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: var(--radius-pill);
  background: var(--ink);
  color: var(--panel);
  font-size: 10px;
  font-weight: 600;
  line-height: 15px;
  text-align: center;
}

.popover {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  right: 0;
  width: 230px;
  display: grid;
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

.send {
  justify-content: center;
}

.label {
  margin: 4px 2px 0;
  color: var(--faint);
  font-size: 12px;
}

.person {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px;
}

.name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 13px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.link {
  flex: none;
  padding: 0;
  border: none;
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}

.link:hover:not(:disabled) {
  color: var(--danger);
}
</style>
