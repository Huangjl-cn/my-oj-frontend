<template>
  <Teleport to="body">
    <div v-if="visible" class="picker-backdrop" @click.self="close">
      <section
        class="picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby="card-picker-title"
      >
        <header>
          <h2 id="card-picker-title">发送</h2>
          <button
            class="icon-btn"
            type="button"
            aria-label="关闭"
            @click="close"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>

        <div class="tabs" role="tablist">
          <button
            v-for="type in TYPES"
            :key="type"
            :class="['tab', { on: tab === type }]"
            type="button"
            role="tab"
            :aria-selected="tab === type"
            @click="choose(type)"
          >
            <AppIcon :name="CARD_META[type].icon" :size="15" />
            {{ CARD_META[type].label }}
          </button>
        </div>

        <p v-if="refusal" class="hint">{{ refusal }}</p>
        <template v-else>
          <UiInput
            v-if="searchable"
            v-model="keyword"
            icon="search"
            :placeholder="tab === 'question' ? '搜题目' : '搜我的笔记'"
            aria-label="搜索"
            autocomplete="off"
          />
          <div class="rows">
            <p v-if="loading && !rows.length" class="hint">加载中…</p>
            <p v-else-if="error" class="hint">{{ error }}</p>
            <p v-else-if="!rows.length" class="hint">没有可以发的</p>
            <button
              v-for="row in rows"
              :key="row.id || 'stats'"
              class="row"
              type="button"
              :disabled="sending"
              @click="pick(row.id)"
            >
              <span class="row-title">{{ row.title }}</span>
              <span class="row-sub">{{ row.sub }}</span>
            </button>
          </div>
        </template>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineProps,
  onBeforeUnmount,
  ref,
  watch,
} from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import { toGeneratedApiId } from "@/services/apiId";
import { CARD_META, CardType, cardRefusal } from "@/services/chatCards";
import { loadNotes } from "@/services/note";
import { loadMyLists, loadOfficialLists } from "@/services/questionList";
import { formatListTime } from "@/services/chat";
import { QuestionControllerService } from "../../../generated";

/**
 * 聊天输入框左边的「+」：挑自己的题目、笔记、题单、提交，或者战绩，直接发到这个会话
 */
type Row = { id: string | null; title: string; sub: string };

const TYPES: CardType[] = ["question", "note", "list", "submission", "stats"];
const LIMIT = 12;

const props = defineProps({
  visible: { type: Boolean, required: true },
  /** 会话状态（friend / open / …），决定能发什么 */
  state: { type: String, required: true },
  me: { type: String, required: true },
  sending: { type: Boolean, default: false },
});

const emit = defineEmits<{
  (event: "update:visible", visible: boolean): void;
  (event: "pick", value: { type: CardType; id: string | null }): void;
}>();

const tab = ref<CardType>("question");
const keyword = ref("");
const rows = ref<Row[]>([]);
const loading = ref(false);
const error = ref("");
let generation = 0;
let searchTimer: number | undefined;

const refusal = computed(() => cardRefusal(tab.value, props.state));
const searchable = computed(
  () => tab.value === "question" || tab.value === "note"
);

const close = () => emit("update:visible", false);

const fetchRows = async (type: CardType, text: string): Promise<Row[]> => {
  switch (type) {
    case "question": {
      const response = await QuestionControllerService.listQuestionVoByPage({
        current: 1,
        pageSize: LIMIT,
        title: text || undefined,
      });
      if (response.code !== 0)
        throw new Error(response.message || "没加载出来");
      return (response.data?.records ?? []).map((item) => ({
        id: String(item.id),
        title: item.title || "（无标题）",
        sub: (item.tags ?? []).slice(0, 3).join(" · "),
      }));
    }
    case "note": {
      const { items } = await loadNotes({ page: 1, keyword: text });
      return items.slice(0, LIMIT).map((item) => ({
        id: item.id,
        title: item.title,
        sub: item.questionTitle || item.snippet,
      }));
    }
    case "list": {
      const [mine, official] = await Promise.all([
        loadMyLists(),
        loadOfficialLists(),
      ]);
      return [...mine, ...official].map((item) => ({
        id: item.id,
        title: item.title,
        sub: `${item.type === "official" ? "官方 · " : ""}${
          item.questionCount
        } 题`,
      }));
    }
    case "submission": {
      const response = await QuestionControllerService.listQuestionSubmitByPage(
        {
          current: 1,
          pageSize: LIMIT,
          userId: toGeneratedApiId(props.me),
        }
      );
      if (response.code !== 0)
        throw new Error(response.message || "没加载出来");
      return (response.data?.records ?? [])
        .filter((item) => item.status === 2 || item.status === 3)
        .map((item) => ({
          id: String(item.id),
          title: item.questionTitle || "提交",
          sub: [
            item.judgeResult === "accepted" ? "通过" : "没通过",
            item.language,
            formatListTime(String(item.createTime ?? "")),
          ]
            .filter(Boolean)
            .join(" · "),
        }));
    }
    default:
      return [
        {
          id: null,
          title: "我的做题战绩",
          sub: "通过题数、连续天数、最近 7 天",
        },
      ];
  }
};

const load = async () => {
  const run = ++generation;
  if (refusal.value) {
    rows.value = [];
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    const result = await fetchRows(tab.value, keyword.value.trim());
    if (run === generation) rows.value = result;
  } catch (cause) {
    if (run === generation) {
      rows.value = [];
      error.value = cause instanceof Error ? cause.message : "没加载出来";
    }
  } finally {
    if (run === generation) loading.value = false;
  }
};

const choose = (type: CardType) => {
  if (tab.value === type) return;
  tab.value = type;
  keyword.value = "";
  rows.value = [];
  void load();
};

const pick = (id: string | null) => emit("pick", { type: tab.value, id });

watch(keyword, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => void load(), 300);
});

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") close();
};

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      keyword.value = "";
      void load();
      document.addEventListener("keydown", onKeydown);
    } else {
      document.removeEventListener("keydown", onKeydown);
    }
  }
);
onBeforeUnmount(() => {
  window.clearTimeout(searchTimer);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<style scoped>
.picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: start center;
  padding: 12vh 16px 16px;
  background: rgb(0 0 0 / 28%);
}

.picker {
  width: min(460px, 100%);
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

.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  background: none;
  color: var(--muted);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.tab:hover {
  color: var(--ink);
}

.tab.on {
  border-color: var(--primary);
  background: var(--primary);
  color: var(--on-primary);
}

.rows {
  max-height: min(340px, 42vh);
  overflow-y: auto;
  margin: 0 -8px;
}

.row {
  width: 100%;
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.row:hover:not(:disabled) {
  background: var(--fill);
}

.row-title,
.row-sub {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.row-title {
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
}

.row-sub {
  color: var(--faint);
  font-size: 12px;
}

.hint {
  margin: 20px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}
</style>
