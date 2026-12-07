<template>
  <span class="user-card-trigger">
    <button
      ref="trigger"
      class="trigger"
      type="button"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="toggle"
    >
      <slot />
    </button>
    <Teleport to="body">
      <div
        v-if="open"
        ref="popover"
        class="user-card-popover"
        role="dialog"
        aria-label="用户卡片"
        :style="position"
      >
        <UserCard
          v-if="card"
          :card="card"
          :home-tab="homeTab"
          @changed="load"
          @navigate="open = false"
        />
        <p v-else class="hint">{{ error || "加载中…" }}</p>
      </div>
    </Teleport>
  </span>
</template>

<script setup lang="ts">
import { defineProps, nextTick, onBeforeUnmount, ref, watch } from "vue";

import UserCard from "@/components/chat/UserCard.vue";
import { fetchUserCard, UserCard as Card } from "@/services/friend";

/**
 * 点头像、名字弹出用户卡片（主页、加好友、发消息）。卡片放在 body 下，面板的 overflow 挡不住；
 * 点外面、按 Esc、按钮被滚走时关掉
 */
const props = defineProps({
  userId: { type: String, required: true },
  /** 卡片上「主页」打开哪一栏 */
  homeTab: { type: String, default: "" },
});

const WIDTH = 300;
const GAP = 8;

const trigger = ref<HTMLElement | null>(null);
const popover = ref<HTMLElement | null>(null);
const open = ref(false);
const card = ref<Card | null>(null);
const error = ref("");
const position = ref<Record<string, string>>({});

const load = async () => {
  error.value = "";
  try {
    card.value = await fetchUserCard(props.userId);
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : "加载失败";
  }
};

const place = () => {
  const rect = trigger.value?.getBoundingClientRect();
  if (!rect) return;
  const left = Math.min(
    Math.max(GAP, rect.left),
    window.innerWidth - WIDTH - GAP
  );
  const below = window.innerHeight - rect.bottom > 240;
  position.value = below
    ? { left: `${left}px`, top: `${rect.bottom + GAP}px` }
    : { left: `${left}px`, bottom: `${window.innerHeight - rect.top + GAP}px` };
};

const toggle = () => {
  open.value = !open.value;
};

const onPointerDown = (event: PointerEvent) => {
  const target = event.target as Node | null;
  if (!target) return;
  if (popover.value?.contains(target) || trigger.value?.contains(target))
    return;
  open.value = false;
};
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") open.value = false;
};
/** 只有按钮跟着滚走了才关：滚的是整页，或者是包着按钮的那块（聊天列表滚动不影响顶栏的卡片） */
const onScroll = (event: Event) => {
  const target = event.target as Node | null;
  if (!target || popover.value?.contains(target)) return;
  if (trigger.value && !target.contains(trigger.value)) return;
  open.value = false;
};

const detach = () => {
  document.removeEventListener("pointerdown", onPointerDown, true);
  document.removeEventListener("keydown", onKeydown);
  window.removeEventListener("scroll", onScroll, true);
  window.removeEventListener("resize", place);
};

watch(open, (value) => {
  if (value) {
    place();
    card.value = null;
    void load();
    void nextTick(() => {
      document.addEventListener("pointerdown", onPointerDown, true);
      document.addEventListener("keydown", onKeydown);
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", place);
    });
  } else {
    detach();
  }
});

onBeforeUnmount(detach);
</script>

<style scoped>
.user-card-trigger {
  display: inline-flex;
  min-width: 0;
}

.trigger {
  display: inline-flex;
  align-items: center;
  gap: inherit;
  min-width: 0;
  padding: 0;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.trigger:hover {
  color: var(--ink);
}

.user-card-popover {
  position: fixed;
  z-index: 2600;
  width: 300px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--panel);
  box-shadow: var(--shadow-float);
  animation: card-in var(--motion-fast) var(--ease-out);
}

.hint {
  margin: 0;
  color: var(--faint);
  font-size: 13px;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .user-card-popover {
    animation: none;
  }
}
</style>
