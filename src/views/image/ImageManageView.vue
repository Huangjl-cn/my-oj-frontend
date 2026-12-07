<template>
  <div class="page">
    <section class="panel page-head">
      <h1>图片管理</h1>
      <div class="head-end">
        <button
          class="icon-btn tip-down tip-end"
          type="button"
          data-tip="刷新"
          aria-label="刷新"
          :disabled="loading"
          @click="refreshAll"
        >
          <AppIcon :name="loading ? 'spinner' : 'refresh'" :size="16" />
        </button>
      </div>
    </section>

    <div class="image-grid">
      <!-- ===== 用量 ===== -->
      <section class="panel stats" aria-label="图片用量">
        <div v-for="item in stats" :key="item.label" class="stat">
          <span class="stat-label">{{ item.label }}</span>
          <b class="stat-value num">{{ item.count }}<small> 张</small></b>
          <span class="stat-sub num">{{ item.bytes }}</span>
        </div>
      </section>

      <!-- ===== 清理 ===== -->
      <section class="panel form-panel cleanup">
        <header class="section-head">
          <div>
            <h2>清理</h2>
            <p class="form-hint">
              删除没人用、上传超过 {{ overview?.graceDays ?? 7 }} 天的图
            </p>
          </div>
          <div class="section-end">
            <span v-if="overview" class="next-run num">
              {{
                overview.cleanupEnabled
                  ? `下次 ${formatDateTime(overview.nextRunTime)}`
                  : "自动清理已关闭"
              }}
            </span>
            <button
              class="btn sm"
              type="button"
              :disabled="running || starting"
              @click="askCleanup"
            >
              <AppIcon
                :name="running ? 'spinner' : 'play'"
                :size="14"
                :class="{ spin: running }"
              />
              {{ running ? "清理中" : "立即清理" }}
            </button>
          </div>
        </header>

        <div class="list-rows table compact runs-cols">
          <div v-if="runs.length" class="list-head">
            <span>时间</span>
            <span>方式</span>
            <span>结果</span>
            <span class="end">删除</span>
            <span class="end">释放</span>
          </div>
          <div v-for="run in pagedRuns" :key="String(run.id)" class="list-row">
            <time class="cell-muted num" :title="durationOf(run)">
              {{ formatDateTime(run.startTime) }}
            </time>
            <span class="cell-muted" :title="triggerOf(run)">
              {{ triggerOf(run) }}
            </span>
            <span
              :class="[
                'run-status',
                describeCleanupRun(run).tone,
                { 'has-detail': describeCleanupRun(run).detail },
              ]"
              :data-tip="describeCleanupRun(run).detail || undefined"
            >
              {{ describeCleanupRun(run).label }}
            </span>
            <span class="cell-stat num end">{{ run.deletedCount ?? 0 }}</span>
            <span class="cell-stat num end">
              {{ formatBytes(run.freedBytes ?? 0) }}
            </span>
          </div>
          <div v-if="!runs.length && !loading" class="list-empty">
            <p>暂无记录</p>
          </div>
        </div>
        <UiPagination
          class="runs-pager"
          :current="runPage"
          :total="runs.length"
          :page-size="RUN_PAGE_SIZE"
          @change="runPage = $event"
        />
      </section>

      <!-- ===== 默认限额 ===== -->
      <section class="panel form-panel limits">
        <h2>默认限额</h2>
        <p class="form-hint">管理员不受限</p>
        <div class="limit-fields">
          <label class="field">
            <span class="field-label">单张图片</span>
            <UiNumberInput
              v-model="limitForm.maxMb"
              :min="0.1"
              :max="HARD_MAX_MB"
              :step="0.5"
              unit="MB"
              aria-label="单张图片上限"
            />
          </label>
          <label class="field">
            <span class="field-label">单张 GIF</span>
            <UiNumberInput
              v-model="limitForm.gifMaxMb"
              :min="0.1"
              :max="HARD_MAX_MB"
              :step="0.5"
              unit="MB"
              aria-label="单张 GIF 上限"
            />
          </label>
          <label class="field">
            <span class="field-label">每人每天</span>
            <UiNumberInput
              v-model="limitForm.dailyCount"
              :min="0"
              :max="10000"
              integer
              unit="张"
              aria-label="每人每天上传张数"
            />
            <span class="field-hint">0 为禁止上传</span>
          </label>
          <label class="field">
            <span class="field-label">每人空间</span>
            <UiNumberInput
              v-model="limitForm.quotaMb"
              :min="0"
              :max="102400"
              integer
              unit="MB"
              aria-label="每人图片空间"
            />
          </label>
        </div>
        <div class="form-actions">
          <button
            class="btn primary sm"
            type="button"
            :disabled="!limitsDirty || savingLimits"
            @click="saveLimits"
          >
            保存
          </button>
        </div>
      </section>

      <!-- ===== 删除一张图 ===== -->
      <section class="panel form-panel delete">
        <h2>删除图片</h2>
        <p class="form-hint">立即删除，不等清理</p>
        <label class="field">
          <span class="field-label">图片地址</span>
          <div class="delete-row">
            <UiInput
              v-model="deleteUrl"
              icon="search"
              placeholder="/img/… 或完整地址"
              clearable
              aria-label="要删除的图片地址"
            />
            <button
              class="btn sm delete-btn"
              type="button"
              :disabled="!deleteUrl.trim() || deleting"
              @click="deleteOpen = true"
            >
              <AppIcon name="trash" :size="14" />
              删除
            </button>
          </div>
        </label>
      </section>

      <!-- ===== 单独限额 ===== -->
      <section class="panel form-panel user-limits">
        <header class="section-head">
          <div>
            <h2>单独限额</h2>
            <p class="form-hint">没填的项用默认限额</p>
          </div>
          <div class="section-end">
            <button class="btn sm" type="button" @click="openLimit(null)">
              <AppIcon name="plus" :size="14" />
              添加
            </button>
          </div>
        </header>

        <div class="list-rows table compact user-limit-cols">
          <div v-if="userLimits.length" class="list-head">
            <span>用户</span>
            <span class="end">单张图片</span>
            <span class="end">单张 GIF</span>
            <span class="end">每天</span>
            <span class="end">空间</span>
            <span class="end">已用</span>
            <span></span>
          </div>
          <div
            v-for="item in userLimits"
            :key="String(item.userId)"
            class="list-row"
          >
            <span class="user-cell">
              <UserAvatar
                :avatar="item.userAvatar"
                :name="item.userName"
                :size="26"
              />
              <span class="cell-title" :title="item.userName">
                {{ item.userName || "未设置昵称" }}
              </span>
              <span class="cell-faint" :title="item.userAccount">
                @{{ item.userAccount }}
              </span>
            </span>
            <span
              v-for="cell in limitCells(item)"
              :key="cell.key"
              :class="[
                'cell-stat',
                'num',
                'end',
                cell.custom ? 'custom' : 'is-default',
              ]"
            >
              {{ cell.text }}
            </span>
            <span class="cell-stat num end">
              {{ formatBytes(item.usedBytes ?? 0) }}
            </span>
            <span class="row-actions">
              <button
                class="icon-btn tip-down"
                type="button"
                data-tip="修改"
                aria-label="修改单独限额"
                @click="openLimit(item)"
              >
                <AppIcon name="edit" :size="16" />
              </button>
              <button
                class="icon-btn danger tip-down tip-end"
                type="button"
                data-tip="恢复默认"
                aria-label="恢复默认限额"
                @click="askReset(item)"
              >
                <AppIcon name="undo" :size="16" />
              </button>
            </span>
          </div>
          <div v-if="!userLimits.length && !loading" class="list-empty">
            <p>没有单独设的人</p>
          </div>
        </div>
      </section>
    </div>

    <UserLimitDialog
      v-model:visible="limitDialog.visible"
      :limit="limitDialog.limit"
      :defaults="savedLimits"
      :existing="userLimits"
      @saved="onLimitSaved"
    />
    <ConfirmDialog
      v-model:visible="cleanupOpen"
      title="立即清理"
      :message="cleanupMessage"
      confirm-text="清理"
      tone="danger"
      @confirm="runNow"
    />
    <ConfirmDialog
      v-model:visible="deleteOpen"
      title="删除图片"
      message="删除后不能恢复"
      confirm-text="删除"
      tone="danger"
      @confirm="deleteImage"
    />
    <ConfirmDialog
      v-model:visible="reset.visible"
      title="恢复默认限额"
      :message="`${reset.name} 的单独限额会删掉`"
      confirm-text="恢复默认"
      tone="danger"
      @confirm="resetLimit"
    />
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import UserLimitDialog from "@/components/image/UserLimitDialog.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiNumberInput from "@/components/ui/UiNumberInput.vue";
import UiPagination from "@/components/ui/UiPagination.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import {
  HARD_MAX_BYTES,
  deleteImageByAdmin,
  describeCleanupRun,
  formToLimits,
  formatBytes,
  limitsToForm,
  loadCleanupRuns,
  loadImageLimits,
  loadImageOverview,
  loadUserLimits,
  removeUserLimit,
  runCleanupNow,
  saveImageLimits,
} from "@/services/image";
import { formatDateTime } from "@/utils/dateTime";
import type {
  ImageCleanupRunVO,
  ImageLimits,
  ImageOverviewVO,
  UserImageLimitVO,
} from "../../../generated";

/**
 * 图片管理（管理员）：用量、每天的清理（下次什么时候、历次记录、立即清理）、
 * 普通用户的默认限额和给某个人单独设的限额、按地址删除一张图
 */
const MB = 1024 * 1024;
const HARD_MAX_MB = HARD_MAX_BYTES / MB;
/** 立即清理后多久刷新一次结果 */
const POLL_MS = 2000;
/** 清理记录每页几条（接口给最近 30 次） */
const RUN_PAGE_SIZE = 10;

const overview = ref<ImageOverviewVO | null>(null);
const runs = ref<ImageCleanupRunVO[]>([]);
const loading = ref(false);
const starting = ref(false);
const running = computed(() => Boolean(overview.value?.running));

const stats = computed(() => {
  const o = overview.value;
  const item = (label: string, count?: number, bytes?: number) => ({
    label,
    count: count ?? 0,
    bytes: formatBytes(bytes ?? 0),
  });
  return [
    item("全部", o?.totalCount, o?.totalBytes),
    item("在用", o?.inUseCount, o?.inUseBytes),
    item("待清理", o?.pendingCount, o?.pendingBytes),
    item("保留中", o?.waitingCount, o?.waitingBytes),
  ];
});

const triggerOf = (run: ImageCleanupRunVO) =>
  run.triggerType === "manual"
    ? `手动${run.operatorName ? ` · ${run.operatorName}` : ""}`
    : "定时";

const runPage = ref(1);
const pagedRuns = computed(() => {
  const start = (runPage.value - 1) * RUN_PAGE_SIZE;
  return runs.value.slice(start, start + RUN_PAGE_SIZE);
});

const durationOf = (run: ImageCleanupRunVO) => {
  if (!run.startTime || !run.endTime) return "";
  const ms =
    new Date(run.endTime).getTime() - new Date(run.startTime).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  return ms < 1000 ? "用时 <1 秒" : `用时 ${(ms / 1000).toFixed(1)} 秒`;
};

const refresh = async () => {
  loading.value = true;
  try {
    const [nextOverview, nextRuns] = await Promise.all([
      loadImageOverview(),
      loadCleanupRuns(),
    ]);
    overview.value = nextOverview;
    runs.value = nextRuns;
    // 记录变少（比如过了 180 天被删）时别停在空页上
    const pages = Math.max(1, Math.ceil(nextRuns.length / RUN_PAGE_SIZE));
    runPage.value = Math.min(runPage.value, pages);
  } catch (error) {
    message.error(error instanceof Error ? error.message : "没加载出来");
  } finally {
    loading.value = false;
  }
};

// 清理在后台跑：开始后每 2 秒看一次，跑完就停
let pollTimer: ReturnType<typeof setTimeout> | undefined;
const pollWhileRunning = () => {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    await refresh();
    if (running.value) pollWhileRunning();
  }, POLL_MS);
};

// 立即清理会真删文件，先确认；打开时顺便刷新一下待删的张数
const cleanupOpen = ref(false);
const cleanupMessage = computed(() => {
  const count = overview.value?.pendingCount ?? 0;
  if (!count) return "现在没有要删的图";
  const bytes = formatBytes(overview.value?.pendingBytes ?? 0);
  return `删除 ${count} 张没人用的图（${bytes}），不能恢复`;
});
const askCleanup = () => {
  cleanupOpen.value = true;
  void refresh();
};

const runNow = async () => {
  cleanupOpen.value = false;
  starting.value = true;
  try {
    await runCleanupNow();
    message.success("已开始清理");
    runPage.value = 1;
    await refresh();
    pollWhileRunning();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "没能开始清理");
  } finally {
    starting.value = false;
  }
};

// ===== 默认限额：表单里用 MB，存的是字节 =====
const limitForm = reactive({
  maxMb: 2,
  gifMaxMb: 3,
  dailyCount: 50,
  quotaMb: 200,
});
const savedLimits = ref<ImageLimits | null>(null);
const savingLimits = ref(false);

const toForm = (limits: ImageLimits) => {
  const form = limitsToForm(limits);
  limitForm.maxMb = form.maxMb ?? 0;
  limitForm.gifMaxMb = form.gifMaxMb ?? 0;
  limitForm.dailyCount = form.dailyCount ?? 0;
  limitForm.quotaMb = form.quotaMb ?? 0;
};

const fromForm = (): ImageLimits => formToLimits(limitForm);

const limitsDirty = computed(() => {
  const saved = savedLimits.value;
  if (!saved) return false;
  const next = fromForm();
  return (
    Math.abs((saved.maxBytes ?? 0) - (next.maxBytes ?? 0)) >= MB / 20 ||
    Math.abs((saved.gifMaxBytes ?? 0) - (next.gifMaxBytes ?? 0)) >= MB / 20 ||
    saved.dailyCount !== next.dailyCount ||
    Math.abs((saved.quotaBytes ?? 0) - (next.quotaBytes ?? 0)) >= MB / 2
  );
});

const loadLimits = async () => {
  try {
    savedLimits.value = await loadImageLimits();
    toForm(savedLimits.value);
  } catch (error) {
    message.error(error instanceof Error ? error.message : "限额没加载出来");
  }
};

const saveLimits = async () => {
  savingLimits.value = true;
  try {
    savedLimits.value = await saveImageLimits(fromForm());
    toForm(savedLimits.value);
    message.success("已保存");
  } catch (error) {
    message.error(error instanceof Error ? error.message : "保存失败");
  } finally {
    savingLimits.value = false;
  }
};

// ===== 单独限额 =====
const userLimits = ref<UserImageLimitVO[]>([]);
const limitDialog = reactive<{
  visible: boolean;
  limit: UserImageLimitVO | null;
}>({ visible: false, limit: null });

const loadUserLimitList = async () => {
  try {
    userLimits.value = await loadUserLimits();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "没加载出来");
  }
};

/** 单独设的项照常显示，用默认的显示「默认」 */
const limitCells = (item: UserImageLimitVO) => {
  const bytes = (value?: number) =>
    value == null ? "默认" : formatBytes(value);
  return [
    { key: "max", text: bytes(item.maxBytes), custom: item.maxBytes != null },
    {
      key: "gif",
      text: bytes(item.gifMaxBytes),
      custom: item.gifMaxBytes != null,
    },
    {
      key: "daily",
      text: item.dailyCount == null ? "默认" : `${item.dailyCount} 张`,
      custom: item.dailyCount != null,
    },
    {
      key: "quota",
      text: bytes(item.quotaBytes),
      custom: item.quotaBytes != null,
    },
  ];
};

const openLimit = (item: UserImageLimitVO | null) => {
  limitDialog.limit = item;
  limitDialog.visible = true;
};

const onLimitSaved = async () => {
  message.success("已保存");
  await loadUserLimitList();
};

// 恢复默认会删掉这个人单独设的值，先确认
const reset = reactive<{
  visible: boolean;
  userId: UserImageLimitVO["userId"];
  name: string;
}>({ visible: false, userId: undefined, name: "" });

const askReset = (item: UserImageLimitVO) => {
  reset.userId = item.userId;
  reset.name = item.userName || `@${item.userAccount ?? ""}`;
  reset.visible = true;
};

const resetLimit = async () => {
  reset.visible = false;
  try {
    await removeUserLimit(reset.userId);
    message.success("已恢复默认");
    await loadUserLimitList();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "没能恢复默认");
  }
};

const refreshAll = () =>
  Promise.all([refresh(), loadUserLimitList()]).then(() => undefined);

// ===== 删除一张图 =====
const deleteUrl = ref("");
const deleteOpen = ref(false);
const deleting = ref(false);

const deleteImage = async () => {
  deleteOpen.value = false;
  deleting.value = true;
  try {
    await deleteImageByAdmin(deleteUrl.value);
    message.success("已删除");
    deleteUrl.value = "";
    await refresh();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "删除失败");
  } finally {
    deleting.value = false;
  }
};

onMounted(async () => {
  await Promise.all([refresh(), loadLimits(), loadUserLimitList()]);
  if (running.value) pollWhileRunning();
});

onBeforeUnmount(() => clearTimeout(pollTimer));
</script>

<style scoped>
.image-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--page-gap);
  align-content: start;
  padding-bottom: 20px;
}

.stats,
.cleanup,
.user-limits {
  grid-column: 1 / -1;
}

/* ===== 用量：四格 ===== */
.stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: 6px;
}

.stat {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 16px 20px;
}

.stat + .stat {
  border-left: 1px solid var(--line);
}

.stat-label {
  color: var(--muted);
  font-size: 13px;
}

.stat-value {
  color: var(--ink);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-value small {
  color: var(--muted);
  font-size: 13px;
  font-weight: 500;
}

.stat-sub {
  color: var(--body);
  font-size: 13px;
}

/* ===== 面板标题：左边标题和说明，右边操作（和标题块上下居中） ===== */
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.section-head h2 {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
  font-weight: 700;
}

.section-head .form-hint {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 13.5px;
}

.section-end {
  display: flex;
  flex: none;
  align-items: center;
  gap: 12px;
}

.next-run {
  color: var(--muted);
  font-size: 13px;
  white-space: nowrap;
}

/* ===== 面板里的表格：文字和面板标题左对齐（行的悬停底色往外多出 14px） ===== */
.form-panel > .list-rows {
  margin: 14px -14px 0;
  padding: 0;
}

.compact > .list-row {
  min-height: 44px;
  padding-top: 6px;
  padding-bottom: 6px;
}

.list-head > .end,
.list-row > .end {
  justify-self: end;
  text-align: right;
}

.runs-cols {
  grid-template-columns:
    minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 0.7fr)
    minmax(0, 0.7fr);
}

.runs-pager {
  margin-top: 8px;
}

.run-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--body);
  font-size: 13px;
  white-space: nowrap;
}

.run-status::before {
  content: "";
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

/* 有原因的（删不掉、没删完、中断）：虚线下划线，悬停看原因 */
.run-status.has-detail {
  justify-self: start;
  text-decoration: underline dotted var(--line-strong);
  text-underline-offset: 4px;
  cursor: help;
}

.run-status.ok::before {
  background: var(--success);
}

.run-status.warn::before {
  background: var(--warning);
}

.run-status.bad {
  color: var(--danger);
}

.run-status.busy::before {
  background: var(--muted);
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ===== 默认限额 ===== */
.limit-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 18px;
  align-items: start;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

/* ===== 删除一张图：标签和输入框跟左边限额的第一排在一条线上 ===== */
.delete-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

.delete-row :deep(.ui-input) {
  flex: 1;
  min-width: 0;
}

/* 和旁边的输入框一样高 */
.delete-btn {
  height: 40px;
}

.delete-btn:not(:disabled) {
  color: var(--danger);
}

/* ===== 单独限额 ===== */
.user-limit-cols {
  grid-template-columns:
    minmax(0, 2fr) repeat(5, minmax(0, 1fr))
    max-content;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-cell .cell-title {
  flex: 0 1 auto;
  font-size: 14px;
}

.user-cell .cell-faint {
  flex: 1 1 0;
  min-width: 0;
}

/* 单独设的值加深，用默认的显示浅色「默认」 */
.cell-stat.custom {
  color: var(--ink);
  font-weight: 600;
}

.cell-stat.is-default {
  color: var(--faint);
}

@media (max-width: 1080px) {
  .image-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .stat:nth-child(3) {
    border-left: none;
  }

  .next-run {
    display: none;
  }

  /* 窄屏：清理记录不显示「释放」，单独限额不显示「单张 GIF」「已用」 */
  .runs-cols {
    grid-template-columns:
      minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr)
      minmax(0, 0.7fr);
  }

  .runs-cols .list-head > :nth-child(5),
  .runs-cols .list-row > :nth-child(5) {
    display: none;
  }

  .user-limit-cols {
    grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr)) max-content;
  }

  .user-limit-cols .list-head > :nth-child(3),
  .user-limit-cols .list-row > :nth-child(3),
  .user-limit-cols .list-head > :nth-child(6),
  .user-limit-cols .list-row > :nth-child(6) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
