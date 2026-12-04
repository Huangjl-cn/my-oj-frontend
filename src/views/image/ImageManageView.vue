<template>
  <div class="page">
    <section class="panel page-head">
      <h1>
        图片管理
        <span v-if="overview" class="count num">{{ overview.totalCount }}</span>
      </h1>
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
        </header>
        <p v-if="overview" class="next-run">
          <template v-if="overview.cleanupEnabled">
            下次
            <b class="num">{{ formatDateTime(overview.nextRunTime) }}</b>
            · 待删 <b class="num">{{ overview.pendingCount }}</b> 张 ·
            {{ formatBytes(overview.pendingBytes ?? 0) }}
          </template>
          <template v-else>自动清理已关闭</template>
        </p>

        <div class="list-rows table runs-cols">
          <div v-if="runs.length" class="list-head">
            <span>时间</span>
            <span>方式</span>
            <span>结果</span>
            <span>删了</span>
            <span>腾出</span>
            <span>备注</span>
          </div>
          <div v-for="run in runs" :key="String(run.id)" class="list-row">
            <time class="cell-muted num" :title="durationOf(run)">
              {{ formatDateTime(run.startTime) }}
            </time>
            <span class="cell-muted" :title="triggerOf(run)">
              {{ triggerOf(run) }}
            </span>
            <span :class="['run-status', describeCleanupStatus(run).tone]">
              {{ describeCleanupStatus(run).label }}
            </span>
            <span class="cell-stat num">{{ run.deletedCount ?? 0 }}</span>
            <span class="cell-stat num">
              {{ formatBytes(run.freedBytes ?? 0) }}
            </span>
            <span class="cell-faint" :title="noteOf(run)">
              {{ noteOf(run) }}
            </span>
          </div>
          <div v-if="!runs.length && !loading" class="list-empty">
            <p>暂无记录</p>
          </div>
        </div>
      </section>

      <!-- ===== 上传限额 ===== -->
      <section class="panel form-panel limits">
        <h2>上传限额</h2>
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
        <div class="delete-row">
          <UiInput
            v-model="deleteUrl"
            icon="search"
            placeholder="图片地址"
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
      </section>
    </div>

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
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiNumberInput from "@/components/ui/UiNumberInput.vue";
import {
  HARD_MAX_BYTES,
  deleteImageByAdmin,
  describeCleanupStatus,
  formatBytes,
  loadCleanupRuns,
  loadImageLimits,
  loadImageOverview,
  runCleanupNow,
  saveImageLimits,
} from "@/services/image";
import { formatDateTime } from "@/utils/dateTime";
import type {
  ImageCleanupRunVO,
  ImageLimits,
  ImageOverviewVO,
} from "../../../generated";

/**
 * 图片管理（管理员）：用量、每天的清理（下次什么时候、会删几张、历次记录、立即清理）、
 * 普通用户的上传限额、按地址删除一张图
 */
const MB = 1024 * 1024;
const HARD_MAX_MB = HARD_MAX_BYTES / MB;
/** 立即清理后多久刷新一次结果 */
const POLL_MS = 2000;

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

const noteOf = (run: ImageCleanupRunVO) => {
  if (run.status === "interrupted") return "服务重启中断";
  const parts = [run.message, run.moreLeft ? "未删完" : ""];
  return parts.filter(Boolean).join("；");
};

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
    await refresh();
    pollWhileRunning();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "没能开始清理");
  } finally {
    starting.value = false;
  }
};

// ===== 上传限额：表单里用 MB，存的是字节 =====
const limitForm = reactive({
  maxMb: 2,
  gifMaxMb: 3,
  dailyCount: 50,
  quotaMb: 200,
});
const savedLimits = ref<ImageLimits | null>(null);
const savingLimits = ref(false);

const toForm = (limits: ImageLimits) => {
  limitForm.maxMb = Math.round(((limits.maxBytes ?? 0) / MB) * 10) / 10;
  limitForm.gifMaxMb = Math.round(((limits.gifMaxBytes ?? 0) / MB) * 10) / 10;
  limitForm.dailyCount = limits.dailyCount ?? 0;
  limitForm.quotaMb = Math.round((limits.quotaBytes ?? 0) / MB);
};

const fromForm = (): ImageLimits => ({
  maxBytes: Math.round(limitForm.maxMb * MB),
  gifMaxBytes: Math.round(limitForm.gifMaxMb * MB),
  dailyCount: limitForm.dailyCount,
  quotaBytes: Math.round(limitForm.quotaMb * MB),
});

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
  await Promise.all([refresh(), loadLimits()]);
  if (running.value) pollWhileRunning();
});

onBeforeUnmount(() => clearTimeout(pollTimer));
</script>

<style scoped>
.image-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-content: start;
  padding-bottom: 20px;
}

.stats,
.cleanup {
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

/* ===== 清理 ===== */
.section-head {
  display: flex;
  align-items: flex-start;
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

.next-run {
  margin: 14px 0 6px;
  color: var(--body);
  font-size: 13.5px;
}

.next-run b {
  color: var(--ink);
  font-weight: 600;
}

.runs-cols {
  grid-template-columns:
    max-content minmax(5em, max-content) max-content 4em 5em
    minmax(0, 1fr);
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

/* ===== 上传限额 ===== */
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

/* ===== 删除一张图 ===== */
.delete-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

.delete-row :deep(.ui-input) {
  flex: 1;
  min-width: 0;
}

.delete-btn:not(:disabled) {
  color: var(--danger);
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

  .runs-cols {
    grid-template-columns: max-content minmax(0, 1fr) max-content 4em;
  }

  .runs-cols .list-head > :nth-child(n + 5),
  .runs-cols .list-row > :nth-child(n + 5) {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
