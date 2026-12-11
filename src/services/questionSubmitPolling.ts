import { QuestionSubmitVO } from "../../generated";
import {
  isJudging,
  QuestionSubmitRequest,
  requestQuestionSubmit,
  QuestionSubmitQueueStatus,
  QuestionSubmitQueueStatusRequest,
} from "@/services/questionSubmit";
import { ApiId } from "@/services/apiId";

/**
 * 等判题结果：结果主要靠推送（judge，收到就 nudge 马上查一次），轮询只是兜底，防推送丢了。
 * 第一次马上查，之后隔 3 秒、5 秒、再往后每 10 秒；出错时加倍等（最多 30 秒）；
 * 页面隐藏时不查，回来马上查一次；最多等 5 分钟
 */
export const QUESTION_SUBMIT_POLL_STEPS = [3000, 5000, 10000];
export const QUESTION_SUBMIT_POLL_MAX_BACKOFF = 30000;
export const QUESTION_SUBMIT_POLL_TIMEOUT = 5 * 60 * 1000;

type PollerOptions = {
  onUpdate: (submission: QuestionSubmitVO) => void;
  onTimeout?: () => void;
  onError?: (error: unknown) => void;
  request?: (submitId: ApiId) => QuestionSubmitRequest;
  queueRequest?: (submitId: ApiId) => QuestionSubmitQueueStatusRequest;
  onQueueUpdate?: (queueStatus: QuestionSubmitQueueStatus) => void;
  /** 每次之间等多久：第 n 次用第 n 个，用完一直用最后一个 */
  steps?: number[];
  /** 每次都等这么久（测试用，给了就不用 steps） */
  interval?: number;
  /** 最多等多久；null 是一直等 */
  timeout?: number | null;
};

/** 第 round 次（从 0 起）之后等多久；连着出错 failures 次时加倍 */
export const nextPollDelay = (
  steps: number[],
  round: number,
  failures: number
) => {
  const step = steps[Math.min(round, steps.length - 1)];
  if (failures <= 0) return step;
  return Math.min(
    step * 2 ** failures,
    Math.max(step, QUESTION_SUBMIT_POLL_MAX_BACKOFF)
  );
};

const pageHidden = () =>
  typeof document !== "undefined" && document.visibilityState === "hidden";

export const createQuestionSubmitPoller = (options: PollerOptions) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeRequest: QuestionSubmitRequest | undefined;
  let activeQueueRequest: QuestionSubmitQueueStatusRequest | undefined;
  let generation = 0;
  /** 现在这一轮的「马上查一次」：没在查时直接查，正在查时查完接着查；finished：推送说判完了，直接取结果 */
  let pollNow: ((finished: boolean) => void) | undefined;
  /** 去掉这一轮对页面显示、隐藏的监听 */
  let detach: (() => void) | undefined;

  const stop = () => {
    generation += 1;
    detach?.();
    detach = undefined;
    if (timer) clearTimeout(timer);
    timer = undefined;
    activeRequest?.cancel();
    activeRequest = undefined;
    activeQueueRequest?.cancel();
    activeQueueRequest = undefined;
    pollNow = undefined;
  };

  const start = (submitId: ApiId) => {
    stop();
    const currentGeneration = generation;
    const startedAt = Date.now();
    const steps = options.interval
      ? [options.interval]
      : QUESTION_SUBMIT_POLL_STEPS;
    const timeout =
      options.timeout === undefined
        ? QUESTION_SUBMIT_POLL_TIMEOUT
        : options.timeout;
    const makeRequest = options.request ?? requestQuestionSubmit;
    const makeQueueRequest = options.queueRequest;
    let queuePollingActive = Boolean(makeQueueRequest);
    let round = 0;
    let failures = 0;
    let busy = false;
    let again = false;
    /** 隐藏时到点了：等页面回来再查 */
    let waitingForPage = false;

    const active = () => currentGeneration === generation;

    const onVisible = () => {
      if (active() && !pageHidden() && waitingForPage) {
        waitingForPage = false;
        void poll();
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisible);
      detach = () =>
        document.removeEventListener("visibilitychange", onVisible);
    }

    const finish = stop;

    const schedule = () => {
      if (!active()) return;
      if (again) {
        // 查的时候来了推送：不等了，接着查
        again = false;
        void poll();
        return;
      }
      const delay = nextPollDelay(steps, round, failures);
      round += 1;
      timer = setTimeout(() => {
        timer = undefined;
        if (pageHidden()) {
          waitingForPage = true;
          return;
        }
        void poll();
      }, delay);
    };

    const poll = async () => {
      if (!active()) return;
      if (timeout != null && Date.now() - startedAt >= timeout) {
        finish();
        options.onTimeout?.();
        return;
      }
      busy = true;
      try {
        if (queuePollingActive && makeQueueRequest) {
          activeQueueRequest = makeQueueRequest(submitId);
          try {
            const queueStatus = await activeQueueRequest.promise;
            if (!active()) return;
            activeQueueRequest = undefined;

            if (queueStatus) {
              options.onQueueUpdate?.(queueStatus);
              if (isJudging(queueStatus.status)) {
                failures = 0;
                schedule();
                return;
              }
              queuePollingActive = false;
            }
          } catch {
            if (!active()) return;
            activeQueueRequest = undefined;
            // 排队接口出错：接着查详情，不耽误出结果
          }
        }

        activeRequest = makeRequest(submitId);
        try {
          const submission = await activeRequest.promise;
          if (!active()) return;
          activeRequest = undefined;

          if (!submission) {
            finish();
            return;
          }

          failures = 0;
          options.onUpdate(submission);
          if (!isJudging(submission.status)) {
            finish();
            return;
          }
        } catch (error) {
          if (!active()) return;
          activeRequest = undefined;
          failures += 1;
          options.onError?.(error);
        }
        schedule();
      } finally {
        busy = false;
      }
    };

    pollNow = (finished) => {
      if (!active()) return;
      if (finished) queuePollingActive = false;
      if (busy) {
        again = true;
        return;
      }
      if (timer) clearTimeout(timer);
      timer = undefined;
      waitingForPage = false;
      void poll();
    };

    void poll();
  };

  /**
   * 马上查一次（收到这个提交的推送、推送通道重连时）。finished：推送说已经判完了，不再查排队状态，直接取结果
   */
  const nudge = (finished = false) => pollNow?.(finished);

  return { start, stop, nudge };
};
