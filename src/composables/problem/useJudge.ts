import message from "@arco-design/web-vue/es/message";
import { computed, getCurrentScope, onScopeDispose, ref } from "vue";

import { onRealtime } from "@/composables/useRealtime";

import { ApiId } from "@/services/apiId";
import {
  getJudgeResultPresentation,
  getQuestionSubmitRank,
  getSubmissionRankPercent,
  isJudging,
  normalizeQuestionSubmitQueueStatus,
  QuestionSubmitQueueStatus,
  requestMyQuestionSubmit,
  requestQuestionSubmitQueueStatus,
  splitJudgeMessage,
} from "@/services/questionSubmit";
import { createQuestionSubmitPoller } from "@/services/questionSubmitPolling";
import {
  QuestionControllerService,
  QuestionSubmitAddRequest,
  QuestionSubmitQueueStatusVO,
  QuestionSubmitRankVO,
  QuestionSubmitSummaryVO,
  QuestionSubmitVO,
} from "../../../generated";

type Submission = QuestionSubmitVO | QuestionSubmitSummaryVO;

/**
 * 提交和判题：提交代码、等结果、判完取同语言排名。结果显示在编辑器底部的判题结果条里。
 * 进度主要靠推送（judge：开始判、判完、排队位置变了），收到就马上查一次；
 * 轮询只是兜底（3、5、10 秒，见 questionSubmitPolling），5 分钟还没判完就只等推送
 */
export const useJudge = (options: {
  /** 每次状态变化（包括刚提交、判题中、判完） */
  onUpdate?: (submission: Submission) => void;
  /** 判完（通过、没通过、判题失败） */
  onFinished?: (submission: Submission) => void;
}) => {
  const result = ref<Submission | null>(null);
  const visible = ref(false);
  const submitting = ref(false);
  const queueStatus = ref<QuestionSubmitQueueStatus | null>(null);
  const detailsOpen = ref(true);
  const rank = ref<QuestionSubmitRankVO>();
  let rankRequest = 0;

  const presentation = computed(() => {
    const base = getJudgeResultPresentation(result.value ?? undefined);
    if (base.tone !== "pending" || !submitting.value) return base;
    if (queueStatus.value?.status === 0) return { ...base, label: "排队中" };
    if (queueStatus.value?.status === 1) return { ...base, label: "判题中" };
    return base;
  });
  const messageParts = computed(() =>
    splitJudgeMessage(presentation.value.message)
  );
  const queueAhead = computed(() => {
    const count = Number(queueStatus.value?.aheadCount);
    return Number.isFinite(count) && count >= 0 ? count : 0;
  });
  const timeBeatPercent = computed(() =>
    getSubmissionRankPercent(rank.value?.timeBeaten, rank.value?.timeTotal)
  );
  const memoryBeatPercent = computed(() =>
    getSubmissionRankPercent(rank.value?.memoryBeaten, rank.value?.memoryTotal)
  );

  const loadRank = async (submitId?: ApiId) => {
    const current = ++rankRequest;
    rank.value = undefined;
    if (submitId == null) return;
    try {
      const value = await getQuestionSubmitRank(submitId);
      if (current === rankRequest) rank.value = value;
    } catch {
      // 排名只是附加信息，取不到就不显示
    }
  };

  /** 正在等的提交；轮询超时后还留着，等它的推送 */
  let watchingId: string | null = null;
  /** 同上，给页面看（我的提交里打开着同一条时，详情不再自己轮询） */
  const watching = ref<string | null>(null);
  const setWatching = (id: string | null) => {
    watchingId = id;
    watching.value = id;
  };

  const poller = createQuestionSubmitPoller({
    // 自己的提交：判完时带上题目最新的提交数、通过数
    request: requestMyQuestionSubmit,
    queueRequest: requestQuestionSubmitQueueStatus,
    onQueueUpdate: (status) => {
      queueStatus.value = status;
    },
    onUpdate: (submission) => {
      result.value = submission;
      options.onUpdate?.(submission);
      if (isJudging(submission.status)) return;
      setWatching(null);
      submitting.value = false;
      detailsOpen.value = true;
      if (getJudgeResultPresentation(submission).tone === "passed") {
        void loadRank(submission.id);
      }
      options.onFinished?.(submission);
    },
    onTimeout: () => {
      // 不再轮询，但还等着这个提交的推送：判完了照样显示
      submitting.value = false;
      queueStatus.value = null;
      message.info("排队比较久，判完会自动显示");
    },
    onError: () => undefined,
  });

  const stop = () => {
    poller.stop();
    setWatching(null);
    submitting.value = false;
    queueStatus.value = null;
  };

  // 推送：这个提交的进度变了。排队文字直接用推送里的；判完了才去取结果（还在轮询就马上查一次，
  // 轮询已经超时就重新开始取一次）
  const offJudge = onRealtime("judge", (data) => {
    const status = normalizeQuestionSubmitQueueStatus(
      data as QuestionSubmitQueueStatusVO
    );
    if (!status || watchingId == null) return;
    if (String(status.submissionId) !== watchingId) return;
    if (submitting.value) {
      queueStatus.value = status;
      if (!isJudging(status.status)) poller.nudge(true);
    } else if (!isJudging(status.status)) {
      submitting.value = true;
      poller.start(watchingId);
    }
  });
  // 推送通道重连：中间的推送可能丢了，马上查一次
  const offReady = onRealtime("ready", () => {
    if (submitting.value) poller.nudge();
  });
  if (getCurrentScope()) {
    onScopeDispose(() => {
      offJudge();
      offReady();
      poller.stop();
    });
  }

  /** 换题时清空 */
  const reset = () => {
    stop();
    rankRequest += 1;
    rank.value = undefined;
    result.value = null;
    visible.value = false;
    detailsOpen.value = true;
  };

  const startWatching = (submission: Submission) => {
    if (submission.id == null) return;
    setWatching(String(submission.id));
    visible.value = true;
    detailsOpen.value = true;
    result.value = submission;
    submitting.value = true;
    queueStatus.value = null;
    rankRequest += 1;
    rank.value = undefined;
    poller.start(submission.id);
  };

  const submit = async (request: QuestionSubmitAddRequest) => {
    if (submitting.value) return false;
    stop();
    submitting.value = true;
    try {
      const response = await QuestionControllerService.doQuestionSubmit(
        request
      );
      if (response.code !== 0) {
        submitting.value = false;
        message.error(`提交失败，${response.message || "请稍后重试"}`);
        return false;
      }
      const submission: Submission = { id: response.data, status: 0 };
      startWatching(submission);
      options.onUpdate?.(submission);
      return true;
    } catch {
      submitting.value = false;
      message.error("提交失败，请稍后重试");
      return false;
    }
  };

  /** 打开题目时如果有还在判的提交，接着看它的结果 */
  const resume = (submission: Submission) => {
    if (!isJudging(submission.status) || submitting.value) return;
    startWatching(submission);
  };

  const toggleDetails = () => {
    detailsOpen.value = !detailsOpen.value;
  };

  /** 收起判题结果条（判题中不能收） */
  const hide = () => {
    if (!submitting.value) visible.value = false;
  };

  return {
    result,
    visible,
    submitting,
    watching,
    queueStatus,
    queueAhead,
    detailsOpen,
    presentation,
    messageParts,
    rank,
    timeBeatPercent,
    memoryBeatPercent,
    submit,
    resume,
    stop,
    reset,
    toggleDetails,
    hide,
  };
};

export type Judge = ReturnType<typeof useJudge>;
