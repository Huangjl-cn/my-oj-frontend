<template>
  <div class="page">
    <section class="panel page-head">
      <h1>题目反馈</h1>
      <UiSegmented
        :model-value="String(status)"
        :options="statusOptions"
        label="状态"
        @update:model-value="changeStatus"
      />
      <div class="head-end">
        <button
          class="icon-btn tip-down tip-end"
          type="button"
          data-tip="刷新"
          aria-label="刷新"
          :disabled="loading"
          @click="refresh"
        >
          <AppIcon :name="loading ? 'spinner' : 'refresh'" :size="16" />
        </button>
      </div>
    </section>

    <div class="feedback-grid">
      <section class="panel list" aria-label="反馈列表">
        <p v-if="error" class="empty">{{ error }}</p>
        <p v-else-if="loading && !items.length" class="empty">加载中…</p>
        <p v-else-if="!items.length" class="empty">
          {{ status === 0 ? "没有待处理的反馈" : "还没有" }}
        </p>
        <button
          v-for="item in items"
          :key="item.id"
          :class="['row', { on: item.id === selectedId }]"
          type="button"
          @click="select(item.id)"
        >
          <UserAvatar
            :avatar="item.user?.userAvatar"
            :name="item.user?.userName"
            :size="32"
          />
          <span class="row-main">
            <span class="row-top">
              <strong>{{ item.questionTitle || "题目已删除" }}</strong>
              <span class="chip">{{ item.typeText }}</span>
              <span
                v-if="status === 0 && item.questionPending > 1"
                class="chip warn"
              >
                {{ item.questionPending }} 条
              </span>
            </span>
            <span class="row-sub">{{ item.content }}</span>
          </span>
          <span class="row-time">{{ formatListTime(item.createTime) }}</span>
        </button>
        <UiPagination
          v-if="total > PAGE_SIZE"
          :current="page"
          :total="total"
          :page-size="PAGE_SIZE"
          @change="changePage"
        />
      </section>

      <section class="panel detail" aria-label="反馈详情">
        <p v-if="!selected" class="empty">选一条反馈</p>
        <template v-else>
          <header class="question">
            <router-link
              v-if="selected.questionTitle"
              :to="`/problem/${selected.questionId}`"
              class="question-title"
            >
              {{ selected.questionTitle }}
            </router-link>
            <strong v-else class="question-title">题目已删除</strong>
            <span class="facts">
              {{ selected.user?.userName || "已注销用户" }} ·
              {{ selected.typeText }}
              <template v-if="selected.language">
                · {{ getLanguageShortText(selected.language, languages) }}
              </template>
              · {{ formatListTime(selected.createTime) }}
            </span>
          </header>

          <p class="content">{{ selected.content }}</p>

          <div v-if="selected.images.length" class="shots">
            <a
              v-for="url in selected.images"
              :key="url"
              :href="url"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="看大图"
            >
              <img :src="url" alt="截图" loading="lazy" />
            </a>
          </div>

          <form
            v-if="selected.status === 0"
            class="decide"
            @submit.prevent="submit"
          >
            <UiSegmented
              :model-value="String(decision)"
              :options="DECISIONS"
              label="处理结果"
              @update:model-value="(value) => (decision = Number(value) as 1 | 2)"
            />
            <textarea
              v-model="reply"
              class="reply"
              rows="2"
              :maxlength="FEEDBACK_REPLY_MAX"
              placeholder="回复（选填）"
              aria-label="回复"
            ></textarea>
            <label v-if="selected.questionPending > 1" class="check">
              <input v-model="includeSameQuestion" type="checkbox" />
              这道题另外 {{ selected.questionPending - 1 }} 条一起处理
            </label>
            <div class="decide-actions">
              <button class="btn primary" type="submit" :disabled="submitting">
                处理
              </button>
            </div>
          </form>
          <div v-else class="handled">
            <span>
              {{ FEEDBACK_STATUS_TEXT[selected.status] }}
              <template v-if="selected.handlerName">
                · {{ selected.handlerName }}
              </template>
              <template v-if="selected.handleTime">
                · {{ formatListTime(selected.handleTime) }}
              </template>
            </span>
            <p v-if="selected.reply" class="reply-text">{{ selected.reply }}</p>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiPagination from "@/components/ui/UiPagination.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { usePendingFeedback } from "@/composables/usePendingFeedback";
import { formatListTime } from "@/services/chat";
import {
  Feedback,
  FEEDBACK_REPLY_MAX,
  FEEDBACK_STATUS_TEXT,
  FeedbackStatus,
  handleFeedback,
  loadFeedbackPage,
} from "@/services/feedback";
import {
  getLanguageShortText,
  getSupportedLanguageOptions,
  LanguageOption,
} from "@/services/questionStarterCode";

/**
 * 题目反馈（管理员）：左边按状态列出，右边看一条（题目、谁反馈的、说明、截图），
 * 再处理：已修复或不用改，可以回一句，同一道题的可以一起处理
 */
const PAGE_SIZE = 20;

const DECISIONS = [
  { value: "1", label: "已修复" },
  { value: "2", label: "不用改" },
];

const route = useRoute();
const router = useRouter();
const pending = usePendingFeedback();

const status = ref<FeedbackStatus>(
  ([0, 1, 2] as const).find((value) => String(value) === route.query.status) ??
    0
);
const statusOptions = computed(() => [
  {
    value: "0",
    label: pending.count.value ? `待处理 ${pending.count.value}` : "待处理",
  },
  { value: "1", label: "已修复" },
  { value: "2", label: "不用改" },
]);

const items = ref<Feedback[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref("");
const selectedId = ref("");
const selected = computed(
  () => items.value.find((item) => item.id === selectedId.value) ?? null
);

const decision = ref<1 | 2>(1);
const reply = ref("");
const includeSameQuestion = ref(false);
const submitting = ref(false);

const select = (id: string) => {
  selectedId.value = id;
  decision.value = 1;
  reply.value = "";
  includeSameQuestion.value = false;
};

const loadList = async () => {
  loading.value = true;
  error.value = "";
  try {
    const result = await loadFeedbackPage(status.value, page.value, PAGE_SIZE);
    items.value = result.records;
    total.value = result.total;
    if (!items.value.some((item) => item.id === selectedId.value)) {
      const first = items.value[0];
      if (first) select(first.id);
      else selectedId.value = "";
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "反馈没加载出来";
  } finally {
    loading.value = false;
  }
};

const refresh = () => {
  void pending.refresh();
  void loadList();
};

const changeStatus = (value: string) => {
  status.value = Number(value) as FeedbackStatus;
  page.value = 1;
  selectedId.value = "";
  void router.replace({ query: { ...route.query, status: value } });
  void loadList();
};

const changePage = (value: number) => {
  page.value = value;
  void loadList();
};

const submit = async () => {
  const item = selected.value;
  if (!item) return;
  submitting.value = true;
  try {
    await handleFeedback(
      item.id,
      decision.value,
      reply.value,
      includeSameQuestion.value
    );
    message.success("已处理");
    selectedId.value = "";
    refresh();
  } catch (cause) {
    message.error(cause instanceof Error ? cause.message : "处理失败");
  } finally {
    submitting.value = false;
  }
};

/** 反馈里存的是语言的取值（java），显示成名字（Java） */
const languages = ref<LanguageOption[]>([]);

onMounted(() => {
  refresh();
  getSupportedLanguageOptions()
    .then((options) => (languages.value = options))
    .catch(() => undefined);
});
</script>

<style scoped>
.feedback-grid {
  display: grid;
  grid-template-columns: minmax(300px, 420px) minmax(0, 1fr);
  align-items: start;
  gap: var(--page-gap);
}

.list {
  display: grid;
  gap: 2px;
  padding: 8px;
}

.row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: var(--body);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.row:hover {
  background: var(--fill);
}

.row.on {
  background: var(--fill-strong);
}

.row-main {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.row-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.row-top strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.row-sub {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.row-time {
  align-self: start;
  color: var(--faint);
  font-size: 12px;
}

.chip {
  flex: none;
  padding: 0 7px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--muted);
  font-size: 11.5px;
  line-height: 18px;
}

.chip.warn {
  background: color-mix(in srgb, var(--danger) 10%, transparent);
  color: var(--danger);
}

.detail {
  display: grid;
  gap: 16px;
  padding: 22px 24px;
}

.question {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.question-title {
  overflow: hidden;
  color: var(--ink);
  font-size: 17px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
  text-decoration: none;
}

a.question-title:hover {
  text-decoration: underline;
}

.facts {
  color: var(--muted);
  font-size: 12.5px;
}

.content {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--fill);
  color: var(--body);
  font-size: 13.5px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.shots {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.shots a {
  width: 120px;
  height: 90px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--fill);
}

.shots img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.decide {
  display: grid;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.reply {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  background: var(--panel);
  color: var(--ink);
  font: inherit;
  font-size: 13px;
  resize: vertical;
}

.reply:focus-visible {
  outline: none;
  border-color: var(--line-strong);
  box-shadow: var(--focus-ring);
}

.check {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--body);
  font-size: 13.5px;
  cursor: pointer;
}

.decide-actions {
  display: flex;
  justify-content: flex-end;
}

.handled {
  display: grid;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 13.5px;
}

.reply-text {
  margin: 0;
  color: var(--body);
  white-space: pre-wrap;
}

.empty {
  margin: 28px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

@media (max-width: 960px) {
  .feedback-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
