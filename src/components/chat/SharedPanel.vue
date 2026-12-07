<template>
  <aside class="shared-panel" aria-label="分享过的">
    <header class="shared-head">
      <h3>分享过的</h3>
      <button
        class="icon-btn"
        type="button"
        data-tip="关闭"
        aria-label="关闭"
        @click="emit('close')"
      >
        <AppIcon name="close" :size="18" />
      </button>
    </header>

    <div class="filters" role="tablist">
      <button
        v-for="option in FILTERS"
        :key="option.value"
        :class="['chip', { on: filter === option.value }]"
        type="button"
        role="tab"
        :aria-selected="filter === option.value"
        @click="choose(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div class="shared-body">
      <p v-if="error && !items.length" class="hint">
        {{ error }}
        <button class="link" type="button" @click="load(true)">重试</button>
      </p>
      <p v-else-if="loaded && !items.length" class="hint">还没有分享过</p>
      <div v-for="item in items" :key="item.id" class="shared-item">
        <span class="who">
          {{ item.senderId === me ? "我" : peerName }} ·
          {{ formatListTime(item.createTime) }}
        </span>
        <ChatCard
          v-if="item.card"
          :card="item.card"
          :from-me="item.senderId === me"
          :sender-name="peerName"
          @open="(card) => emit('open-card', card)"
        />
      </div>
      <button
        v-if="hasMore"
        class="btn sm more"
        type="button"
        :disabled="loading"
        @click="load(false)"
      >
        {{ loading ? "加载中…" : "更多" }}
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineProps,
  onMounted,
  PropType,
  ref,
} from "vue";

import ChatCard from "@/components/chat/cards/ChatCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import {
  ChatMessage,
  Conversation,
  conversationName,
  formatListTime,
} from "@/services/chat";
import {
  CARD_META,
  CARD_TYPES,
  CardType,
  ChatCard as Card,
} from "@/services/chatCards";
import { loadSharedInChat } from "@/services/share";

/** 「分享过的」：这个会话里的卡片，按类型筛，新的在前 */
const PAGE = 30;
const FILTERS: { value: CardType | ""; label: string }[] = [
  { value: "", label: "全部" },
  ...CARD_TYPES.map((type) => ({ value: type, label: CARD_META[type].label })),
];

const props = defineProps({
  conversation: { type: Object as PropType<Conversation>, required: true },
  me: { type: String, required: true },
});

const emit = defineEmits<{
  (event: "close"): void;
  (event: "open-card", card: Card): void;
}>();

const peerName = computed(() => conversationName(props.conversation));
const filter = ref<CardType | "">("");
const items = ref<ChatMessage[]>([]);
const loading = ref(false);
const loaded = ref(false);
const hasMore = ref(false);
const error = ref("");
let generation = 0;

const load = async (reset: boolean) => {
  const run = ++generation;
  loading.value = true;
  error.value = "";
  try {
    const before = reset ? "" : items.value[items.value.length - 1]?.id ?? "";
    const page = await loadSharedInChat(props.conversation.id, {
      type: filter.value,
      beforeId: before || undefined,
      limit: PAGE,
    });
    if (run !== generation) return;
    items.value = reset ? page : [...items.value, ...page];
    hasMore.value = page.length === PAGE;
    loaded.value = true;
  } catch (cause) {
    if (run !== generation) return;
    error.value = cause instanceof Error ? cause.message : "没加载出来";
  } finally {
    if (run === generation) loading.value = false;
  }
};

const choose = (value: CardType | "") => {
  if (filter.value === value) return;
  filter.value = value;
  items.value = [];
  loaded.value = false;
  void load(true);
};

onMounted(() => load(true));
</script>

<style scoped>
.shared-panel {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.shared-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  margin: 18px 18px 6px 22px;
}

h3 {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 22px 10px;
}

.chip {
  height: 28px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}

.chip:hover {
  color: var(--ink);
}

.chip.on {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--on-primary);
}

.shared-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: grid;
  align-content: start;
  gap: 14px;
  padding: 4px 22px 22px;
}

.shared-item {
  display: grid;
  gap: 6px;
}

.who {
  color: var(--faint);
  font-size: 12px;
}

.hint {
  margin: 40px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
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

.more {
  justify-self: center;
}
</style>
