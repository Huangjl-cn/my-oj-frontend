import { computed, getCurrentScope, onScopeDispose, ref, Ref } from "vue";

import { onRealtime } from "@/composables/useRealtime";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import {
  getJudgeResultPresentation,
  getQuestionSubmitRank,
  isJudging,
  listMyQuestionSubmissions,
  requestMyQuestionSubmit,
} from "@/services/questionSubmit";
import { createQuestionSubmitPoller } from "@/services/questionSubmitPolling";
import {
  QuestionSubmitRankVO,
  QuestionSubmitSummaryVO,
  QuestionSubmitVO,
} from "../../../generated";

export type SubmissionTabKey = `submission:${string}`;

export type SubmissionTab = {
  key: SubmissionTabKey;
  id: ApiId;
  label: string;
  detail: QuestionSubmitVO | null;
  loading: boolean;
  error: string;
  rank?: QuestionSubmitRankVO;
  rankLoading: boolean;
  rankError: string;
};

const PAGE_SIZE = 10;

/** 列表一行要的字段（详情、判题结果条拿到的是完整的提交） */
const toSummary = (
  submission: QuestionSubmitVO | QuestionSubmitSummaryVO
): QuestionSubmitSummaryVO => ({
  id: submission.id,
  questionId: submission.questionId,
  language: submission.language,
  judgeInfo: submission.judgeInfo,
  status: submission.status,
  createTime: submission.createTime,
  updateTime: submission.updateTime,
});

/**
 * 做题页左边「我的提交」：分页列表，点开一条在新标签里看详情（还在判的会接着轮询）。
 * 刚交的、判完的直接改本地的列表（trackSubmitted / applyResult），不再整页重拉。
 */
export const useMySubmissions = (options: {
  questionId: Ref<ApiId | null>;
  /** 判题结果条正在等这条提交：详情不再自己轮询，判完由 applyResult 送过来 */
  watched?: (id: ApiId) => boolean;
}) => {
  const items = ref<QuestionSubmitSummaryVO[]>([]);
  const page = ref(1);
  const total = ref(0);
  const loading = ref(false);
  const error = ref("");
  const tabs = ref<SubmissionTab[]>([]);
  const pollers = new Map<
    string,
    ReturnType<typeof createQuestionSubmitPoller>
  >();

  // 打开着的提交详情判完了（推送 judge）：马上取结果；推送通道重连时都查一次
  const offJudge = onRealtime("judge", (data) => {
    const push = data as { submissionId?: unknown; status?: unknown } | null;
    if (push?.submissionId == null || isJudging(Number(push.status))) return;
    pollers.get(`submission:${String(push.submissionId)}`)?.nudge(true);
  });
  const offReady = onRealtime("ready", () => {
    for (const poller of pollers.values()) poller.nudge();
  });
  if (getCurrentScope()) {
    onScopeDispose(() => {
      offJudge();
      offReady();
    });
  }

  /** 取一页提交记录；返回这一页，取不到时返回空数组 */
  const load = async (): Promise<QuestionSubmitSummaryVO[]> => {
    const questionId = options.questionId.value;
    if (questionId == null) return [];
    loading.value = true;
    error.value = "";
    try {
      const response = await listMyQuestionSubmissions({
        questionId: toGeneratedApiId(questionId),
        current: page.value,
        pageSize: PAGE_SIZE,
      });
      if (String(options.questionId.value) !== String(questionId)) return [];
      if (response.code !== 0) {
        throw new Error(response.message || "加载提交记录失败");
      }
      items.value = response.data?.records ?? [];
      total.value = Number(response.data?.total ?? 0);
      return items.value;
    } catch (cause) {
      if (String(options.questionId.value) !== String(questionId)) return [];
      items.value = [];
      total.value = 0;
      error.value = cause instanceof Error ? cause.message : "加载提交记录失败";
      return [];
    } finally {
      if (String(options.questionId.value) === String(questionId)) {
        loading.value = false;
      }
    }
  };

  const changePage = (value: number) => {
    page.value = value;
    void load();
  };

  const updateTab = (key: string, changes: Partial<SubmissionTab>) => {
    const index = tabs.value.findIndex((tab) => tab.key === key);
    if (index === -1) return;
    tabs.value[index] = { ...tabs.value[index], ...changes };
  };

  const loadTabRank = async (key: string, submissionId: ApiId) => {
    updateTab(key, { rankLoading: true, rankError: "" });
    try {
      updateTab(key, { rank: await getQuestionSubmitRank(submissionId) });
    } catch (cause) {
      updateTab(key, {
        rankError: cause instanceof Error ? cause.message : "排名暂不可用",
      });
    } finally {
      updateTab(key, { rankLoading: false });
    }
  };

  /** 详情标签拿到了这条提交的最新状态 */
  const showDetail = (key: string, submission: QuestionSubmitVO) => {
    updateTab(key, { detail: submission, loading: false, error: "" });
    const tab = tabs.value.find((item) => item.key === key);
    if (
      tab &&
      !isJudging(submission.status) &&
      getJudgeResultPresentation(submission).tone === "passed" &&
      !tab.rank &&
      !tab.rankLoading &&
      submission.id != null
    ) {
      void loadTabRank(key, submission.id);
    }
  };

  /**
   * 判完了一条（判题结果条或详情取到的）：改列表里那一行、开着的详情，不重拉整页。
   * 列表里没有这一条（在别的页、还没加载）就算了
   */
  const applyResult = (submission: QuestionSubmitVO) => {
    if (submission.id == null) return;
    const id = String(submission.id);
    const index = items.value.findIndex((item) => String(item.id) === id);
    if (index >= 0) {
      items.value[index] = { ...items.value[index], ...toSummary(submission) };
    }
    const key = `submission:${id}`;
    if (tabs.value.some((tab) => tab.key === key)) {
      if (!isJudging(submission.status)) pollers.get(key)?.stop();
      showDetail(key, submission);
    }
  };

  /** 刚交了一条：在第一页最前面插一行「等待中」，不重拉整页 */
  const trackSubmitted = (submission: QuestionSubmitSummaryVO) => {
    if (submission.id == null) return;
    total.value += 1;
    if (page.value !== 1) return;
    const id = String(submission.id);
    if (items.value.some((item) => String(item.id) === id)) return;
    items.value = [
      {
        createTime: new Date().toISOString(),
        ...toSummary(submission),
        status: submission.status ?? 0,
      },
      ...items.value,
    ].slice(0, PAGE_SIZE);
  };

  const createTabPoller = (key: string) =>
    createQuestionSubmitPoller({
      request: requestMyQuestionSubmit,
      onUpdate: (submission) => {
        showDetail(key, submission);
        if (isJudging(submission.status)) {
          // 判题结果条也在等这一条：交给它，免得同一条提交两路轮询
          if (submission.id != null && options.watched?.(submission.id)) {
            pollers.get(key)?.stop();
          }
          return;
        }
        applyResult(submission);
      },
      onTimeout: () => {
        updateTab(key, {
          loading: false,
          error: "判题等待超时，请稍后刷新提交记录",
        });
      },
      onError: (cause) => {
        updateTab(key, {
          loading: false,
          error: cause instanceof Error ? cause.message : "加载提交详情失败",
        });
      },
    });

  /** 打开一条提交的详情标签，已经开着就直接返回它 */
  const openTab = (submission: QuestionSubmitSummaryVO) => {
    if (submission.id == null) return undefined;
    const idText = String(submission.id);
    const key = `submission:${idText}` as const;
    if (tabs.value.some((tab) => tab.key === key)) return key;
    tabs.value.push({
      key,
      id: submission.id,
      label: `#${idText.slice(-6)}`,
      detail: null,
      loading: true,
      error: "",
      rankLoading: false,
      rankError: "",
    });
    const poller = createTabPoller(key);
    pollers.set(key, poller);
    poller.start(submission.id);
    return key;
  };

  const closeTab = (key: string) => {
    pollers.get(key)?.stop();
    pollers.delete(key);
    tabs.value = tabs.value.filter((tab) => tab.key !== key);
  };

  /** 换题或离开页面时：停掉所有轮询，清空列表 */
  const reset = () => {
    for (const poller of pollers.values()) poller.stop();
    pollers.clear();
    tabs.value = [];
    items.value = [];
    total.value = 0;
    page.value = 1;
    error.value = "";
  };

  return {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    loading,
    error,
    tabs,
    hasPages: computed(() => total.value > PAGE_SIZE),
    load,
    changePage,
    applyResult,
    trackSubmitted,
    openTab,
    closeTab,
    reset,
  };
};

export type MySubmissions = ReturnType<typeof useMySubmissions>;
