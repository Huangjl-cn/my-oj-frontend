<template>
  <Teleport to="body">
    <div v-if="visible" class="find-backdrop" @click.self="close">
      <section
        class="find-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="find-user-title"
      >
        <header>
          <h2 id="find-user-title">找人</h2>
          <button
            class="icon-btn"
            type="button"
            aria-label="关闭"
            @click="close"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>
        <form class="search" @submit.prevent="search">
          <UiInput
            ref="input"
            v-model="account"
            icon="search"
            placeholder="完整的账号"
            aria-label="账号"
            autocomplete="off"
          />
          <button
            class="btn primary search-btn"
            type="submit"
            :disabled="!account.trim() || loading"
          >
            查找
          </button>
        </form>
        <p v-if="error" class="hint">{{ error }}</p>
        <p v-else-if="searched && !card" class="hint">没找到这个账号</p>
        <UserCard
          v-else-if="card"
          :card="card"
          @changed="search"
          @navigate="close"
        />
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import {
  defineEmits,
  defineProps,
  nextTick,
  onBeforeUnmount,
  ref,
  watch,
} from "vue";

import UserCard from "@/components/chat/UserCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import { searchByAccount, UserCard as Card } from "@/services/friend";

const props = defineProps({
  visible: { type: Boolean, required: true },
});

const emit = defineEmits<{
  (event: "update:visible", visible: boolean): void;
}>();

const input = ref<InstanceType<typeof UiInput> | null>(null);
const account = ref("");
const card = ref<Card | null>(null);
const searched = ref(false);
const loading = ref(false);
const error = ref("");

const close = () => emit("update:visible", false);

const search = async () => {
  const value = account.value.trim();
  if (!value) return;
  loading.value = true;
  error.value = "";
  try {
    card.value = await searchByAccount(value);
    searched.value = true;
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : "查找失败";
  } finally {
    loading.value = false;
  }
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") close();
};

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      account.value = "";
      card.value = null;
      searched.value = false;
      error.value = "";
      document.addEventListener("keydown", onKeydown);
      void nextTick(() => input.value?.focus?.());
    } else {
      document.removeEventListener("keydown", onKeydown);
    }
  }
);
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<style scoped>
.find-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: start center;
  padding: 14vh 16px 16px;
  background: rgb(0 0 0 / 28%);
}

.find-dialog {
  width: min(420px, 100%);
  display: grid;
  gap: 16px;
  padding: 20px 22px 22px;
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

.search {
  display: flex;
  gap: 8px;
}

.search > :first-child {
  flex: 1;
}

/* 和 40px 的输入框一样高 */
.search-btn {
  height: 40px;
}

.hint {
  margin: 0;
  color: var(--faint);
  font-size: 13px;
}
</style>
