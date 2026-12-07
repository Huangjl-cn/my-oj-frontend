<template>
  <Teleport to="body">
    <div v-if="subject" class="share-backdrop" @click.self="closeShare">
      <section
        class="share-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
      >
        <header>
          <h2 id="share-title">发给好友</h2>
          <button
            class="icon-btn"
            type="button"
            aria-label="关闭"
            @click="closeShare"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>

        <div class="subject">
          <AppIcon :name="meta.icon" :size="16" />
          <span class="subject-label">{{ meta.label }}</span>
          <span class="subject-title" :title="subject.title">{{
            subject.title
          }}</span>
        </div>

        <UiInput
          v-model="keyword"
          icon="search"
          placeholder="搜索"
          aria-label="搜索好友和聊天"
          autocomplete="off"
        />

        <div class="people" role="listbox" aria-multiselectable="true">
          <p v-if="!loaded" class="hint">加载中…</p>
          <p v-else-if="!visible.length" class="hint">
            {{ keyword ? "没有找到" : "还没有好友" }}
          </p>
          <button
            v-for="person in visible"
            :key="person.userId"
            :class="[
              'person',
              {
                on: selected.has(person.userId),
                done: sent.has(person.userId),
              },
            ]"
            type="button"
            role="option"
            :aria-selected="selected.has(person.userId)"
            :disabled="Boolean(person.refusal) || sent.has(person.userId)"
            @click="toggle(person.userId)"
          >
            <UserAvatar
              :avatar="person.avatar"
              :name="person.name"
              :size="34"
            />
            <span class="person-text">
              <strong>{{ person.name }}</strong>
              <span v-if="failures.get(person.userId)" class="error">{{
                failures.get(person.userId)
              }}</span>
              <span v-else-if="person.refusal" class="muted">{{
                person.refusal
              }}</span>
              <span v-else-if="!person.friend" class="muted">陌生人</span>
            </span>
            <span v-if="sent.has(person.userId)" class="sent">已发送</span>
            <span v-else class="check" aria-hidden="true">
              <AppIcon
                v-if="selected.has(person.userId)"
                name="check"
                :size="14"
              />
            </span>
          </button>
        </div>

        <UiInput
          v-model="note"
          placeholder="附一句话（可不填）"
          aria-label="附言"
          :maxlength="CAPTION_MAX"
          @enter="send"
        />

        <footer>
          <span v-if="selected.size" class="count num"
            >已选 {{ selected.size }} 人</span
          >
          <button
            class="btn primary"
            type="button"
            :disabled="!selected.size || sending"
            @click="send"
          >
            <AppIcon v-if="sending" class="spin" name="spinner" :size="15" />
            发送
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useChat } from "@/composables/useChat";
import { useFriends } from "@/composables/useFriends";
import { useShare } from "@/composables/useShare";
import { CAPTION_MAX, CARD_META } from "@/services/chatCards";
import { SHARE_MAX_TARGETS, shareCandidates, shareTo } from "@/services/share";

/**
 * 发给好友：选人（最近聊过的在前，发不了的灰着说原因），附一句话，逐个发；发不了的留在原地说为什么
 */
const { subject, closeShare, markShared } = useShare();
const chat = useChat();
const friends = useFriends();

const keyword = ref("");
const note = ref("");
const selected = reactive(new Set<string>());
const sent = reactive(new Set<string>());
const failures = reactive(new Map<string, string>());
const sending = ref(false);

const meta = computed(() => CARD_META[subject.value?.type ?? "question"]);

const loaded = computed(
  () => chat.conversationsLoaded.value && friends.friendsLoaded.value
);

const candidates = computed(() =>
  subject.value
    ? shareCandidates(
        subject.value.type,
        chat.conversations.value,
        friends.friends.value
      )
    : []
);

const visible = computed(() => {
  const value = keyword.value.trim().toLowerCase();
  return value
    ? candidates.value.filter((person) =>
        person.name.toLowerCase().includes(value)
      )
    : candidates.value;
});

const toggle = (userId: string) => {
  failures.delete(userId);
  if (selected.has(userId)) selected.delete(userId);
  else if (selected.size >= SHARE_MAX_TARGETS) {
    message.warning(`一次最多发给 ${SHARE_MAX_TARGETS} 个人`);
  } else selected.add(userId);
};

const send = async () => {
  const target = subject.value;
  if (!target || !selected.size || sending.value) return;
  sending.value = true;
  try {
    const results = await shareTo({
      type: target.type,
      id: target.id,
      userIds: [...selected],
      message: note.value,
    });
    let ok = 0;
    for (const result of results) {
      selected.delete(result.userId);
      if (result.success) {
        ok += 1;
        sent.add(result.userId);
      } else {
        failures.set(result.userId, result.error || "没发出去");
      }
    }
    if (ok) markShared();
    if (ok === results.length) {
      message.success("已发送");
      closeShare();
    } else if (ok) {
      message.warning(`${results.length - ok} 人没发出去`);
    }
  } catch (error) {
    message.error(error instanceof Error ? error.message : "发送失败");
  } finally {
    sending.value = false;
  }
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") closeShare();
};

watch(
  subject,
  (value, previous) => {
    if (value && !previous) {
      keyword.value = "";
      note.value = "";
      selected.clear();
      sent.clear();
      failures.clear();
      if (!chat.conversationsLoaded.value) void chat.loadConversations();
      if (!friends.friendsLoaded.value) void friends.loadFriends();
      document.addEventListener("keydown", onKeydown);
    } else if (!value) {
      document.removeEventListener("keydown", onKeydown);
    }
  },
  { immediate: true }
);
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<style scoped>
.share-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: start center;
  padding: 12vh 16px 16px;
  background: rgb(0 0 0 / 28%);
}

.share-dialog {
  width: min(440px, 100%);
  display: grid;
  gap: 12px;
  padding: 20px 22px 18px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

h2 {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
}

.subject {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: var(--fill);
  color: var(--muted);
  font-size: 13px;
}

.subject-label {
  flex: none;
}

.subject-title {
  min-width: 0;
  overflow: hidden;
  color: var(--ink);
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.people {
  max-height: min(340px, 40vh);
  overflow-y: auto;
  margin: 0 -8px;
}

.hint {
  margin: 16px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

.person {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.person:hover:not(:disabled),
.person.on {
  background: var(--fill);
}

.person:disabled {
  cursor: default;
}

.person:disabled:not(.done) {
  opacity: 0.55;
}

.person-text {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 1px;
}

.person-text strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.person-text span {
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.muted {
  color: var(--faint);
}

.error {
  color: var(--danger);
}

.check {
  flex: none;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--line-strong);
  border-radius: 50%;
}

.person.on .check {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--on-primary);
}

.sent {
  flex: none;
  color: var(--success);
  font-size: 12px;
}

footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.count {
  color: var(--muted);
  font-size: 13px;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
