<template>
  <div class="page">
    <section class="panel page-head">
      <h1>
        {{ pageTitle }}
        <span class="count num">{{ total }}</span>
      </h1>
      <div class="head-end">
        <router-link class="btn primary sm" to="/add/question">
          <AppIcon name="plus" :size="16" />
          创建题目
        </router-link>
      </div>
    </section>

    <section class="panel list-panel">
      <div class="list-toolbar">
        <UiInput
          v-model="keyword"
          icon="search"
          placeholder="搜索题目"
          clearable
        />
        <UiSegmented
          v-model="reviewFilter"
          :options="REVIEW_FILTERS"
          label="审核状态"
        />
        <div class="toolbar-end">
          <button
            class="icon-btn tip-down tip-end"
            type="button"
            data-tip="刷新"
            aria-label="刷新"
            :disabled="loading"
            @click="loadData"
          >
            <AppIcon name="refresh" :size="17" />
          </button>
        </div>
      </div>

      <div :class="['list-rows', { stale: loading && dataList.length }]">
        <div v-if="dataList.length" :class="['list-head', columnsClass]">
          <span>题目</span>
          <span v-if="scope === 'all'">出题人</span>
          <span>状态</span>
          <span>难度</span>
          <span>提交</span>
          <span>通过</span>
          <span>{{ scope === "mine" ? "更新" : "创建" }}</span>
          <span />
        </div>
        <template v-for="question in dataList" :key="String(question.id)">
          <div
            :class="[
              'list-row',
              columnsClass,
              { open: isExpanded(question.id) },
            ]"
          >
            <div class="title-cell">
              <div class="title-line">
                <router-link
                  class="cell-title"
                  :to="`/problem/${question.id}`"
                  :title="question.title"
                >
                  {{ question.title || "未命名题目" }}
                </router-link>
                <span v-if="topicTags(question).length" class="tag-list">
                  <span
                    v-for="tag in topicTags(question)"
                    :key="tag"
                    class="tag"
                  >
                    {{ tag }}
                  </span>
                </span>
              </div>
              <p
                v-if="
                  statusOf(question) === 'rejected' && question.reviewMessage
                "
                class="review-note"
              >
                {{ question.reviewMessage }}
              </p>
              <p
                v-if="externalImages.get(String(question.id))?.length"
                class="external-note"
                :title="externalImages.get(String(question.id))?.join('\n')"
              >
                {{ externalImages.get(String(question.id))?.length }} 张外链图片
              </p>
            </div>
            <UserIdentity
              v-if="scope === 'all'"
              :user-id="getQuestionUserId(question)"
              :size="26"
              compact
            />
            <span :class="['review-status', statusOf(question)]">
              {{ REVIEW_STATUS_LABELS[statusOf(question)] }}
            </span>
            <DifficultyLabel :difficulty="getDifficulty(tagsOf(question))" />
            <span class="cell-stat num">{{ question.submitNum ?? 0 }}</span>
            <span class="cell-stat num">{{ question.acceptedNum ?? 0 }}</span>
            <time class="cell-faint num">{{
              formatDate(
                scope === "mine" ? question.updateTime : question.createTime
              )
            }}</time>
            <span class="row-actions">
              <button
                v-if="scope === 'all'"
                class="icon-btn tip-up"
                type="button"
                :data-tip="isExpanded(question.id) ? '收起' : '判题配置'"
                :aria-expanded="isExpanded(question.id)"
                aria-label="判题配置"
                @click="toggleExpanded(question.id)"
              >
                <AppIcon
                  name="chevron-down"
                  :size="16"
                  :class="['chevron', { open: isExpanded(question.id) }]"
                />
              </button>
              <template v-if="scope === 'all'">
                <button
                  v-if="statusOf(question) !== 'approved'"
                  class="icon-btn approve tip-up"
                  type="button"
                  data-tip="通过"
                  aria-label="审核通过"
                  :disabled="reviewing"
                  @click="approve(question)"
                >
                  <AppIcon name="check-circle" :size="16" />
                </button>
                <button
                  v-if="statusOf(question) !== 'rejected'"
                  class="icon-btn danger tip-up"
                  type="button"
                  :data-tip="
                    statusOf(question) === 'approved' ? '驳回下架' : '驳回'
                  "
                  aria-label="驳回"
                  :disabled="reviewing"
                  @click="askReject(question)"
                >
                  <AppIcon name="x-circle" :size="16" />
                </button>
              </template>
              <button
                class="icon-btn tip-up"
                type="button"
                data-tip="修改"
                aria-label="修改题目"
                @click="doUpdate(question)"
              >
                <AppIcon name="edit" :size="16" />
              </button>
              <button
                class="icon-btn danger tip-up tip-end"
                type="button"
                data-tip="删除"
                aria-label="删除题目"
                @click="doDelete(question)"
              >
                <AppIcon name="trash" :size="16" />
              </button>
            </span>
          </div>
          <div
            v-if="scope === 'all' && isExpanded(question.id)"
            class="row-extra"
          >
            <QuestionAdminDetailsPanel :question="getAdminQuestion(question)" />
          </div>
        </template>

        <div v-if="!dataList.length && !loading" class="list-empty">
          <CompanionAvatar :size="56" mood="thoughtful" />
          <p>{{ keyword ? "没有找到这道题" : emptyText }}</p>
          <router-link v-if="!keyword" class="btn sm" to="/add/question">
            <AppIcon name="plus" :size="16" />
            创建题目
          </router-link>
        </div>
      </div>

      <UiPagination
        class="list-pager"
        :current="searchParams.current"
        :total="total"
        :page-size="searchParams.pageSize"
        :size-options="pageSizeOptions"
        :size-value="pageSizeValue"
        @change="onPageChange"
        @size-change="onPageSizeChange"
      />
    </section>

    <ConfirmDialog
      v-model:visible="showDeleteDialog"
      title="删除题目"
      :message="`确定删除「${
        pendingDeleteQuestion?.title || ''
      }」吗？题目和它的提交记录都会删掉，不能撤销。`"
      confirm-text="删除题目"
      tone="danger"
      @confirm="confirmDelete"
    />
    <ConfirmDialog
      v-model:visible="rejectTarget.visible"
      :title="`驳回「${rejectTarget.title}」`"
      message="出题人会看到理由"
      confirm-text="驳回"
      tone="danger"
      icon="x-circle"
      :confirm-disabled="!rejectTarget.reason.trim() || reviewing"
      @confirm="confirmReject"
    >
      <textarea
        v-model="rejectTarget.reason"
        class="textarea reject-reason"
        :maxlength="MAX_REJECT_MESSAGE_LENGTH"
        placeholder="比如：用例太少，补几组边界"
        aria-label="驳回理由"
      />
    </ConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, defineProps, reactive, ref, watch, withDefaults } from "vue";
import { useRoute, useRouter } from "vue-router";

import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import DifficultyLabel from "@/components/problem/DifficultyLabel.vue";
import QuestionAdminDetailsPanel from "@/components/question/QuestionAdminDetailsPanel.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiPagination from "@/components/ui/UiPagination.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import UserIdentity from "@/components/user/UserIdentity.vue";
import { usePageSize } from "@/composables/usePageSize";
import { usePendingReviews } from "@/composables/usePendingReviews";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import {
  MAX_REJECT_MESSAGE_LENGTH,
  parseReviewFilter,
  REVIEW_STATUS_LABELS,
  REVIEW_STATUS_VALUES,
  reviewQuestion,
  reviewStatusOf,
  ReviewStatus,
} from "@/services/questionReview";
import { findExternalImages } from "@/services/image";
import { formatDateTime } from "@/utils/dateTime";
import { getDifficulty, getTopicTags } from "@/utils/difficulty";
import { anchorPage } from "@/utils/pageSize";
import {
  Question,
  QuestionControllerService,
  QuestionVO,
} from "../../../generated";

type QuestionListRecord = Question | QuestionVO;

const props = withDefaults(
  defineProps<{
    scope?: "all" | "mine";
  }>(),
  {
    scope: "all",
  }
);

const router = useRouter();
const route = useRoute();
const pageTitle = computed(() =>
  props.scope === "mine" ? "我的题目" : "题目管理"
);
const emptyText = computed(() =>
  props.scope === "mine" ? "还没有出过题" : "题库还是空的"
);
const columnsClass = computed(() =>
  props.scope === "mine" ? "cols-mine" : "cols-all"
);
const dataList = ref<QuestionListRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const keyword = ref("");
const REVIEW_FILTERS = [
  { value: "all", label: "全部" },
  { value: "pending", label: "待审核" },
  { value: "approved", label: "已通过" },
  { value: "rejected", label: "未通过" },
];
/** 图标栏「题目管理」有待审核时带着 ?review=pending 进来 */
const reviewFilter = ref<string>(parseReviewFilter(route.query.review));
const reviewStatusParam = (filter: string) =>
  filter === "all" ? undefined : REVIEW_STATUS_VALUES[filter as ReviewStatus];
// 后台表格：默认一页 10 条，可以换成 20 条
const {
  options: pageSizeOptions,
  value: pageSizeValue,
  pageSize,
  setPageSize,
} = usePageSize("myoj:page-size:manage-questions", [10, 20], 10);
const searchParams = ref({
  pageSize: pageSize.value,
  current: 1,
  title: "",
  reviewStatus: reviewStatusParam(reviewFilter.value),
});
const showDeleteDialog = ref(false);
const pendingDeleteQuestion = ref<QuestionListRecord | null>(null);
const expandedIds = ref<string[]>([]);

/** 管理接口返回的 tags 是 JSON 字符串，普通接口返回数组 */
const tagsOf = (question: QuestionListRecord): string[] => {
  if (Array.isArray(question.tags)) return question.tags;
  if (!question.tags) return [];
  try {
    const tags = JSON.parse(question.tags);
    return Array.isArray(tags) ? tags : [];
  } catch {
    return [];
  }
};
const topicTags = (question: QuestionListRecord) =>
  getTopicTags(tagsOf(question)).slice(0, 3);

const getQuestionUserId = (question: QuestionListRecord) => {
  if ("userId" in question) return question.userId;
  // 没有 userId 的是 QuestionVO：作者 id 在 userVO 里，或者是小写的 userid
  const vo = question as QuestionVO;
  return vo.userVO?.id ?? vo.userid;
};

const getAdminQuestion = (question: QuestionListRecord) => question as Question;

const statusOf = (question: QuestionListRecord) =>
  reviewStatusOf(question.reviewStatus);

const formatDate = (value?: string) => formatDateTime(value).slice(0, 10);

/**
 * 管理员看全部题目时，标出题面、题解里引用外站图片的题（审核时留意：外站删图、开防盗链后会裂）。
 * 值是这些图片的地址，鼠标移上去能看到
 */
const externalImages = computed(() => {
  const found = new Map<string, string[]>();
  if (props.scope !== "all") return found;
  for (const question of dataList.value) {
    const text = `${question.content ?? ""}\n${
      getAdminQuestion(question).answer ?? ""
    }`;
    const images = findExternalImages(text, window.location.host);
    if (images.length) {
      found.set(
        String(question.id),
        images.map((image) => image.url)
      );
    }
  }
  return found;
});

const isExpanded = (questionId?: ApiId) =>
  questionId != null && expandedIds.value.includes(String(questionId));

const toggleExpanded = (questionId?: ApiId) => {
  if (questionId == null) return;
  const id = String(questionId);
  expandedIds.value = isExpanded(questionId)
    ? expandedIds.value.filter((item) => item !== id)
    : [...expandedIds.value, id];
};

let loadGeneration = 0;
const loadData = async () => {
  const generation = ++loadGeneration;
  loading.value = true;
  try {
    const request = {
      ...searchParams.value,
      title: searchParams.value.title || undefined,
    };
    const res =
      props.scope === "mine"
        ? await QuestionControllerService.listMyQuestionVoByPage(request)
        : await QuestionControllerService.listQuestionByPage(request);
    if (generation !== loadGeneration) return;
    if (res.code === 0) {
      dataList.value = res.data?.records ?? [];
      total.value = Number(res.data?.total ?? 0);
    } else {
      message.error(`加载失败，${res.message || "请稍后重试"}`);
    }
  } catch {
    if (generation === loadGeneration) message.error("加载失败，请稍后重试");
  } finally {
    if (generation === loadGeneration) loading.value = false;
  }
};

watch(searchParams, loadData, { deep: true, immediate: true });

let keywordTimer: number | undefined;
watch(keyword, (value) => {
  window.clearTimeout(keywordTimer);
  keywordTimer = window.setTimeout(() => {
    searchParams.value = {
      ...searchParams.value,
      title: value.trim(),
      current: 1,
    };
  }, 300);
});

watch(reviewFilter, (value) => {
  searchParams.value = {
    ...searchParams.value,
    reviewStatus: reviewStatusParam(value),
    current: 1,
  };
});

const onPageChange = (page: number) => {
  searchParams.value = { ...searchParams.value, current: page };
};

/** 换每页条数：翻到原来这一页第一条所在的那一页 */
const onPageSizeChange = (value: string) => {
  const previous = setPageSize(value);
  if (previous == null) return;
  searchParams.value = {
    ...searchParams.value,
    pageSize: pageSize.value,
    current: anchorPage(searchParams.value.current, previous, pageSize.value),
  };
};

const doDelete = (question: QuestionListRecord) => {
  pendingDeleteQuestion.value = question;
  showDeleteDialog.value = true;
};

const confirmDelete = async () => {
  if (pendingDeleteQuestion.value?.id == null) return;
  const res = await QuestionControllerService.deleteQuestion({
    id: toGeneratedApiId(pendingDeleteQuestion.value.id),
  });
  if (res.code === 0) {
    message.success("已删除");
    showDeleteDialog.value = false;
    pendingDeleteQuestion.value = null;
    void loadData();
  } else {
    message.error(`删除失败，${res.message || "请稍后重试"}`);
  }
};

// ===== 审核（题目管理） =====
const { refresh: refreshPendingReviews } = usePendingReviews();
const reviewing = ref(false);
const rejectTarget = reactive({
  visible: false,
  id: null as ApiId | null,
  title: "",
  reason: "",
});

const runReview = async (
  id: ApiId,
  approved: boolean,
  reason?: string
): Promise<boolean> => {
  reviewing.value = true;
  try {
    await reviewQuestion(id, approved, reason);
    message.success(approved ? "已通过" : "已驳回");
    void loadData();
    void refreshPendingReviews();
    return true;
  } catch (error) {
    message.error(error instanceof Error ? error.message : "没有审核上");
    return false;
  } finally {
    reviewing.value = false;
  }
};

const approve = (question: QuestionListRecord) => {
  if (question.id != null) void runReview(question.id, true);
};

const askReject = (question: QuestionListRecord) => {
  rejectTarget.id = question.id ?? null;
  rejectTarget.title = question.title || "未命名题目";
  rejectTarget.reason = "";
  rejectTarget.visible = true;
};

const confirmReject = async () => {
  if (rejectTarget.id == null) return;
  if (await runReview(rejectTarget.id, false, rejectTarget.reason)) {
    rejectTarget.visible = false;
  }
};

const doUpdate = (question: QuestionListRecord) => {
  void router.push({
    path: "/update/question",
    query: {
      id: question.id,
      ...(props.scope === "mine" ? { from: "my" } : {}),
    },
  });
};
</script>

<style scoped>
.cols-all {
  grid-template-columns: minmax(0, 1fr) 150px 64px 64px 56px 56px 96px 192px;
}

.cols-mine {
  grid-template-columns: minmax(0, 1fr) 64px 64px 56px 56px 96px 80px;
}

.title-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
}

.title-line {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
}

/* 没通过的理由：标题下面一行 */
.review-note {
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  color: var(--danger);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 引用外站图片的题：标题下面一行 */
.external-note {
  max-width: 100%;
  margin: 0;
  overflow: hidden;
  color: var(--warning);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 审核状态：小圆点 + 文字，颜色只表示状态 */
.review-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  font-size: 13px;
  white-space: nowrap;
}

.review-status::before {
  content: "";
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: currentColor;
}

.review-status.pending {
  color: var(--warning);
  font-weight: 600;
}

.review-status.rejected {
  color: var(--danger);
}

.review-status.approved::before {
  background: var(--success);
}

.icon-btn.approve:hover:not(:disabled) {
  color: var(--success);
}

.reject-reason {
  margin-top: 12px;
  min-height: 84px;
}

.title-cell .cell-title {
  flex: 0 1 auto;
  text-decoration: none;
}

.title-cell .cell-title:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.title-cell .tag-list {
  flex: 0 1 auto;
}

.chevron {
  transition: transform var(--motion-fast) ease;
}

.chevron.open {
  transform: rotate(180deg);
}

@media (max-width: 1100px) {
  .cols-all {
    grid-template-columns: minmax(0, 1fr) 64px 64px 56px 56px 192px;
  }

  .cols-all > :nth-child(2),
  .cols-all > :nth-child(7) {
    display: none;
  }

  .title-cell .tag-list {
    display: none;
  }
}

@media (max-width: 720px) {
  .cols-all,
  .cols-mine {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }

  .list-row > :not(.title-cell):not(.review-status):not(.row-actions) {
    display: none;
  }
}
</style>
