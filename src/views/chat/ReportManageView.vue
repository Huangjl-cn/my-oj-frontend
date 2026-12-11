<template>
  <div class="page">
    <section class="panel page-head">
      <h1>举报处理</h1>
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

    <div class="report-grid">
      <section class="panel list" aria-label="举报列表">
        <p v-if="error" class="empty">{{ error }}</p>
        <p v-else-if="loading && !reports.length" class="empty">加载中…</p>
        <p v-else-if="!reports.length" class="empty">
          {{ status === 0 ? "没有待处理的举报" : "还没有" }}
        </p>
        <button
          v-for="report in reports"
          :key="report.id"
          :class="['row', { on: report.id === selectedId }]"
          type="button"
          @click="select(report.id)"
        >
          <UserAvatar
            :avatar="report.target?.userAvatar"
            :name="report.target?.userName"
            :size="32"
          />
          <span class="row-main">
            <span class="row-top">
              <strong>{{ report.target?.userName || "已注销用户" }}</strong>
              <span class="chip">{{ report.reasonText }}</span>
              <span v-if="report.targetType === 'user'" class="chip">资料</span>
              <span v-if="report.targetReporters > 1" class="chip warn">
                {{ report.targetReporters }} 人举报
              </span>
            </span>
            <span class="row-sub">{{ summary(report) }}</span>
          </span>
          <span class="row-time">{{ formatListTime(report.createTime) }}</span>
        </button>
        <UiPagination
          v-if="total > PAGE_SIZE"
          :current="page"
          :total="total"
          :page-size="PAGE_SIZE"
          @change="changePage"
        />
      </section>

      <section class="panel detail" aria-label="举报详情">
        <p v-if="!selected" class="empty">选一条举报</p>
        <template v-else>
          <header class="target">
            <UserAvatar
              :avatar="selected.target?.userAvatar"
              :name="selected.target?.userName"
              :size="44"
            />
            <div class="target-text">
              <router-link
                v-if="selected.target"
                :to="`/u/${selected.targetUserId}`"
                class="target-name"
              >
                {{ selected.target.userName }}
              </router-link>
              <strong v-else class="target-name">已注销用户</strong>
              <span class="facts">
                一共被举报 {{ selected.targetTotal }} 次 · 待处理
                {{ selected.targetPending }} 条（{{ selected.targetReporters }}
                人）
                <template v-if="mutedUntil">
                  · 禁止私信到 {{ mutedUntil }}
                </template>
              </span>
            </div>
          </header>

          <div class="block">
            <h2>
              {{ selected.reporter?.userName || "已注销用户" }} 举报了{{
                selected.targetType === "user" ? "资料" : "这条消息"
              }}：{{ selected.reasonText }}
            </h2>
            <p v-if="selected.detail" class="detail-text">
              {{ selected.detail }}
            </p>
          </div>

          <div v-if="selected.profile" class="block snapshot profile">
            <UserAvatar
              :avatar="selected.profile.userAvatar"
              :name="selected.profile.userName"
              :size="40"
            />
            <div>
              <strong>{{ selected.profile.userName || "未设置昵称" }}</strong>
              <p>{{ selected.profile.userProfile || "没有简介" }}</p>
            </div>
          </div>

          <div v-if="selected.message" class="block">
            <h3>前后的聊天</h3>
            <div class="context">
              <div
                v-for="item in contextRows"
                :key="item.id"
                :class="[
                  'context-row',
                  {
                    reported: item.id === selected.message?.id,
                    target: item.senderId === selected.targetUserId,
                  },
                ]"
              >
                <span class="who">{{ senderName(item.senderId) }}</span>
                <span class="what">
                  <StickerImage
                    v-if="item.type === 'sticker' && !item.recalled"
                    :name="item.content"
                    :size="56"
                  />
                  <ChatImage
                    v-else-if="item.image && !item.recalled"
                    :image="item.image"
                  />
                  <MessageContent
                    v-else-if="item.type === 'text' && !item.recalled"
                    :content="item.content"
                  />
                  <span v-else class="muted">{{ describe(item) }}</span>
                </span>
              </div>
            </div>
          </div>

          <form
            v-if="selected.status === 0"
            class="block decide"
            @submit.prevent="submit"
          >
            <h3>处理</h3>
            <UiSegmented
              :model-value="decision"
              :options="DECISIONS"
              label="处理方式"
              @update:model-value="(value) => (decision = value as Decision)"
            />
            <template v-if="decision === 'act'">
              <label v-if="selected.targetType === 'message'" class="check">
                <input v-model="removeContent" type="checkbox" />
                删掉这条消息
              </label>
              <label v-else class="check">
                <input v-model="removeContent" type="checkbox" />
                清空昵称、头像和简介
              </label>
              <div class="penalty">
                <span>处罚</span>
                <UiSegmented
                  :model-value="penalty"
                  :options="PENALTIES"
                  label="处罚"
                  @update:model-value="(value) => (penalty = value as ReportPenalty)"
                />
              </div>
            </template>
            <label v-if="selected.targetPending > 1" class="check">
              <input v-model="includeOthers" type="checkbox" />
              他另外 {{ selected.targetPending - 1 }} 条待处理的举报一起结掉
            </label>
            <div class="decide-actions">
              <button
                class="btn primary"
                type="submit"
                :disabled="submitting || !canSubmit"
              >
                {{ decision === "act" ? "处理" : "驳回" }}
              </button>
            </div>
          </form>
          <p v-else class="block handled">
            {{ resultText(selected.result) }}
            <span v-if="selected.handlerName">
              · {{ selected.handlerName }}
            </span>
            <span v-if="selected.handleTime">
              · {{ formatListTime(selected.handleTime) }}
            </span>
          </p>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import ChatImage from "@/components/chat/ChatImage.vue";
import MessageContent from "@/components/chat/MessageContent.vue";
import StickerImage from "@/components/chat/StickerImage.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiPagination from "@/components/ui/UiPagination.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { usePendingReports } from "@/composables/usePendingReports";
import { ChatMessage, formatListTime, messagePreview } from "@/services/chat";
import {
  handleReport,
  loadReport,
  loadReports,
  Report,
  ReportPenalty,
  ReportStatus,
  resultText,
} from "@/services/report";

/**
 * 举报处理（管理员）：左边按状态列出，右边看一条：被举报的人、举报人和原因、当时的内容、
 * 前后几条聊天，再处理（驳回，或删消息 / 清空资料，加上禁止私信、封号）
 */
const PAGE_SIZE = 20;

type Decision = "reject" | "act";

const DECISIONS = [
  { value: "act", label: "处理" },
  { value: "reject", label: "驳回" },
];

const PENALTIES = [
  { value: "none", label: "不处罚" },
  { value: "mute", label: "禁止私信 7 天" },
  { value: "ban", label: "封号" },
];

const route = useRoute();
const router = useRouter();
const pending = usePendingReports();

const status = ref<ReportStatus>(
  ([0, 1, 2] as const).find((value) => String(value) === route.query.status) ??
    0
);
const statusOptions = computed(() => [
  {
    value: "0",
    label: pending.count.value ? `待处理 ${pending.count.value}` : "待处理",
  },
  { value: "1", label: "已处理" },
  { value: "2", label: "驳回" },
]);

const reports = ref<Report[]>([]);
const total = ref(0);
const page = ref(1);
const loading = ref(false);
const error = ref("");
const selectedId = ref("");
const selected = ref<Report | null>(null);

const loadList = async () => {
  loading.value = true;
  error.value = "";
  try {
    const result = await loadReports(status.value, page.value, PAGE_SIZE);
    reports.value = result.records;
    total.value = result.total;
    if (!reports.value.some((report) => report.id === selectedId.value)) {
      const first = reports.value[0];
      if (first) void select(first.id);
      else {
        selectedId.value = "";
        selected.value = null;
      }
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "举报加载失败";
  } finally {
    loading.value = false;
  }
};

const refresh = () => {
  void pending.refresh();
  void loadList();
};

const changeStatus = (value: string) => {
  status.value = Number(value) as ReportStatus;
  page.value = 1;
  selectedId.value = "";
  void router.replace({ query: { ...route.query, status: value } });
  void loadList();
};

const changePage = (value: number) => {
  page.value = value;
  void loadList();
};

// ===== 一条的详情 =====

const decision = ref<Decision>("act");
const removeContent = ref(true);
const penalty = ref<ReportPenalty>("none");
const includeOthers = ref(false);
const submitting = ref(false);

const select = async (id: string) => {
  selectedId.value = id;
  decision.value = "act";
  removeContent.value = true;
  penalty.value = "none";
  includeOthers.value = false;
  try {
    const report = await loadReport(id);
    if (selectedId.value === id) selected.value = report;
  } catch (cause) {
    message.error(cause instanceof Error ? cause.message : "举报加载失败");
  }
};

const mutedUntil = computed(() => {
  const value = selected.value?.targetMutedUntil;
  return value ? formatListTime(value) : "";
});

/** 前后的聊天；举报时的样子放在原来的位置（之后撤回了也看得到） */
const contextRows = computed<ChatMessage[]>(() => {
  const report = selected.value;
  if (!report?.message) return [];
  const rows = report.context.length ? report.context : [report.message];
  return rows.map((item) =>
    item.id === report.message?.id ? { ...report.message, id: item.id } : item
  );
});

const senderName = (senderId: string) => {
  const report = selected.value;
  if (!report) return "";
  if (senderId === report.targetUserId) {
    return report.target?.userName || "被举报人";
  }
  return report.reporter?.userName || "举报人";
};

const describe = (item: ChatMessage) => {
  if (item.removed) return "已删除";
  if (item.recalled) return "已撤回";
  if (item.type === "system") return item.content;
  return messagePreview(item, "");
};

const summary = (report: Report) => {
  if (report.targetType === "user") {
    return report.profile?.userProfile || report.profile?.userName || "资料";
  }
  return report.message ? messagePreview(report.message, "") : "";
};

const canSubmit = computed(
  () =>
    decision.value === "reject" ||
    removeContent.value ||
    penalty.value !== "none"
);

const submit = async () => {
  const report = selected.value;
  if (!report || !canSubmit.value) return;
  submitting.value = true;
  try {
    await handleReport(report.id, {
      reject: decision.value === "reject",
      deleteMessage:
        decision.value === "act" &&
        report.targetType === "message" &&
        removeContent.value,
      clearProfile:
        decision.value === "act" &&
        report.targetType === "user" &&
        removeContent.value,
      penalty: decision.value === "act" ? penalty.value : "none",
      includeOthers: includeOthers.value,
    });
    message.success(decision.value === "act" ? "已处理" : "已驳回");
    selectedId.value = "";
    refresh();
  } catch (cause) {
    message.error(cause instanceof Error ? cause.message : "处理失败");
  } finally {
    submitting.value = false;
  }
};

onMounted(refresh);
</script>

<style scoped>
.report-grid {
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
  gap: 18px;
  padding: 22px 24px;
}

.target {
  display: flex;
  align-items: center;
  gap: 12px;
}

.target-text {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.target-name {
  color: var(--ink);
  font-size: 17px;
  font-weight: 700;
  text-decoration: none;
}

a.target-name:hover {
  text-decoration: underline;
}

.facts {
  color: var(--muted);
  font-size: 12.5px;
}

.block h2,
.block h3 {
  margin: 0 0 8px;
  color: var(--ink);
  font-size: 14px;
  font-weight: 700;
}

.detail-text {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--fill);
  color: var(--body);
  font-size: 13.5px;
  white-space: pre-wrap;
}

.snapshot.profile {
  display: flex;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.snapshot.profile p {
  margin: 4px 0 0;
  color: var(--body);
  font-size: 13px;
}

.context {
  display: grid;
  gap: 2px;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.context-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 10px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
}

.context-row .who {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.context-row.target .who {
  color: var(--danger);
}

.context-row.reported {
  background: color-mix(in srgb, var(--danger) 8%, transparent);
}

.what {
  min-width: 0;
  color: var(--ink);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.muted {
  color: var(--faint);
}

.decide {
  display: grid;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.check {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--body);
  font-size: 13.5px;
  cursor: pointer;
}

.penalty {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  color: var(--body);
  font-size: 13.5px;
}

.decide-actions {
  display: flex;
  justify-content: flex-end;
}

.handled {
  margin: 0;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  color: var(--muted);
  font-size: 13.5px;
}

.empty {
  margin: 28px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

@media (max-width: 960px) {
  .report-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
