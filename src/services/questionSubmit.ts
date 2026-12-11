import {
  JudgeInfo,
  QuestionControllerService,
  QuestionSubmitArchiveQueryRequest,
  QuestionSubmitGroupQueryRequest,
  QuestionSubmitQueryRequest,
  QuestionSubmitRankVO,
  QuestionSubmitQueueStatusVO,
  QuestionSubmitSummaryVO,
  QuestionSubmitVO,
  QuestionSubmitCaseVO,
} from "../../generated";
import { CancelablePromise } from "../../generated/core/CancelablePromise";
import { ApiId, toGeneratedApiId } from "@/services/apiId";

type CompatibleQuestionSubmit = Omit<QuestionSubmitVO, "judgeInfo"> & {
  judgeInfo?: JudgeInfo | string | null;
};

export type QuestionSubmitRequest = {
  promise: Promise<QuestionSubmitVO | undefined>;
  cancel: () => void;
};

export type QuestionSubmitQueueStatus = {
  submissionId?: ApiId;
  status?: number;
  aheadCount?: number;
  queueLength?: number;
};

export type QuestionSubmitQueueStatusRequest = {
  promise: Promise<QuestionSubmitQueueStatus | undefined>;
  cancel: () => void;
};

export const QUESTION_SUBMIT_REQUEST_TIMEOUT = 10000;

export const normalizeJudgeInfo = (
  judgeInfo?: JudgeInfo | string | null
): JudgeInfo | undefined => {
  if (typeof judgeInfo !== "string") return judgeInfo ?? undefined;

  try {
    const parsed = JSON.parse(judgeInfo);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as JudgeInfo;
    }
  } catch {
    // Some compatible backends return the diagnostic itself instead of JSON.
  }

  return { message: judgeInfo };
};

export function normalizeQuestionSubmit(
  submission: CompatibleQuestionSubmit
): QuestionSubmitVO;
export function normalizeQuestionSubmit(
  submission?: CompatibleQuestionSubmit
): QuestionSubmitVO | undefined;
export function normalizeQuestionSubmit(
  submission?: CompatibleQuestionSubmit
): QuestionSubmitVO | undefined {
  if (!submission) return undefined;
  return {
    ...submission,
    judgeInfo: normalizeJudgeInfo(submission.judgeInfo),
  };
}

export const listQuestionSubmissions = async (
  query: QuestionSubmitArchiveQueryRequest
) => {
  const response = await QuestionControllerService.listQuestionSubmitByPage(
    query
  );
  if (response.data?.records) {
    response.data = {
      ...response.data,
      records: response.data.records.map(
        (submission: CompatibleQuestionSubmit) =>
          normalizeQuestionSubmit(submission)
      ),
    };
  }
  return response;
};

export const listQuestionSubmitGroups = async (
  query: QuestionSubmitGroupQueryRequest
) => {
  return QuestionControllerService.listQuestionSubmitGroupByPage(query);
};

export const getQuestionSubmitRank = async (
  submitId: ApiId
): Promise<QuestionSubmitRankVO | undefined> => {
  const response = await QuestionControllerService.getQuestionSubmitRank(
    toGeneratedApiId(submitId)
  );
  if (response.code !== 0) {
    throw new Error(response.message || "加载提交排名失败");
  }
  return response.data;
};

/**
 * 「超过 x%」：保留一位小数，往下取（99.96% 不会显示成 100%）；正好 100% 时不带小数
 */
export const formatBeatPercent = (value: number) => {
  const clamped = Math.min(100, Math.max(0, Number(value) || 0));
  // 加一点点再往下取：85.3 * 10 在浮点里是 852.999…
  const floored = Math.floor(clamped * 10 + 1e-9) / 10;
  return floored >= 100 ? "100%" : `${floored.toFixed(1)}%`;
};

export const getSubmissionRankPercent = (beaten?: number, total?: number) => {
  const normalizedBeaten = Number(beaten);
  const normalizedTotal = Number(total);
  if (
    !Number.isFinite(normalizedBeaten) ||
    !Number.isFinite(normalizedTotal) ||
    normalizedTotal <= 0
  ) {
    return null;
  }
  return Math.min(100, Math.max(0, (normalizedBeaten / normalizedTotal) * 100));
};

export const listMyQuestionSubmissions = async (
  query: Pick<QuestionSubmitQueryRequest, "questionId" | "current" | "pageSize">
) => {
  const response = await QuestionControllerService.listMyQuestionSubmitByPage(
    query
  );
  if (response.data?.records) {
    response.data = {
      ...response.data,
      records: response.data.records.map((submission) => ({
        ...submission,
        judgeInfo: normalizeJudgeInfo(submission.judgeInfo),
      })),
    };
  }
  return response;
};

type CompatibleQuestionSubmitResponse = {
  code?: number;
  data?: CompatibleQuestionSubmit;
  message?: string;
};

type CompatibleQuestionSubmitQueueStatusResponse = {
  code?: number;
  data?: QuestionSubmitQueueStatusVO;
  message?: string;
};

export const normalizeQuestionSubmitQueueStatus = (
  status?: QuestionSubmitQueueStatusVO
): QuestionSubmitQueueStatus | undefined => {
  if (!status) return undefined;
  return {
    submissionId:
      status.submissionId == null ? undefined : String(status.submissionId),
    status: status.status == null ? undefined : Number(status.status),
    aheadCount:
      status.aheadCount == null ? undefined : Number(status.aheadCount),
    queueLength:
      status.queueLength == null ? undefined : Number(status.queueLength),
  };
};

const createQuestionSubmitRequest = (
  request: CancelablePromise<CompatibleQuestionSubmitResponse>,
  timeout: number
): QuestionSubmitRequest => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  const promise = new Promise<QuestionSubmitVO | undefined>(
    (resolve, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        request.cancel();
      }, timeout);

      request
        .then((response) => {
          if (response.code !== 0) {
            reject(new Error(response.message || "查询判题结果失败"));
            return;
          }
          resolve(normalizeQuestionSubmit(response.data));
        })
        .catch((error) => {
          reject(timedOut ? new Error("查询判题结果超时") : error);
        })
        .finally(() => {
          if (timeoutId) clearTimeout(timeoutId);
        });
    }
  );

  return {
    promise,
    cancel: () => {
      if (timeoutId) clearTimeout(timeoutId);
      request.cancel();
    },
  };
};

export const requestQuestionSubmit = (
  submitId: ApiId,
  timeout = QUESTION_SUBMIT_REQUEST_TIMEOUT
): QuestionSubmitRequest => {
  const request = QuestionControllerService.getQuestionSubmitById(
    toGeneratedApiId(submitId)
  );
  return createQuestionSubmitRequest(
    request as CancelablePromise<CompatibleQuestionSubmitResponse>,
    timeout
  );
};

export const requestMyQuestionSubmit = (
  submitId: ApiId,
  timeout = QUESTION_SUBMIT_REQUEST_TIMEOUT
): QuestionSubmitRequest => {
  const request = QuestionControllerService.getMyQuestionSubmitById(
    toGeneratedApiId(submitId)
  );
  return createQuestionSubmitRequest(
    request as CancelablePromise<CompatibleQuestionSubmitResponse>,
    timeout
  );
};

const createQuestionSubmitQueueStatusRequest = (
  request: CancelablePromise<CompatibleQuestionSubmitQueueStatusResponse>,
  timeout: number
): QuestionSubmitQueueStatusRequest => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  const promise = new Promise<QuestionSubmitQueueStatus | undefined>(
    (resolve, reject) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        request.cancel();
      }, timeout);

      request
        .then((response) => {
          if (response.code !== 0) {
            reject(new Error(response.message || "查询判题队列失败"));
            return;
          }
          resolve(normalizeQuestionSubmitQueueStatus(response.data));
        })
        .catch((error) => {
          reject(timedOut ? new Error("查询判题队列超时") : error);
        })
        .finally(() => {
          if (timeoutId) clearTimeout(timeoutId);
        });
    }
  );

  return {
    promise,
    cancel: () => {
      if (timeoutId) clearTimeout(timeoutId);
      request.cancel();
    },
  };
};

export const requestQuestionSubmitQueueStatus = (
  submitId: ApiId,
  timeout = QUESTION_SUBMIT_REQUEST_TIMEOUT
): QuestionSubmitQueueStatusRequest => {
  const request = QuestionControllerService.getQuestionSubmitQueueStatus(
    toGeneratedApiId(submitId)
  );
  return createQuestionSubmitQueueStatusRequest(
    request as CancelablePromise<CompatibleQuestionSubmitQueueStatusResponse>,
    timeout
  );
};

export const isJudging = (status?: number) => status === 0 || status === 1;

export const formatJudgeMemory = (memory?: number) =>
  memory == null ? "--" : `${(memory / 1024).toFixed(2)} MB`;

export const splitJudgeMessage = (message?: string) => {
  if (!message) return { title: "", details: "" };
  const [title, ...detailLines] = message.split(/\r?\n/);
  return { title, details: detailLines.join("\n") };
};

export type JudgeResultTone = "pending" | "passed" | "failed";

export const getJudgeResultPresentation = (
  submission?: Pick<QuestionSubmitSummaryVO, "status" | "judgeInfo">
) => {
  const status = submission?.status;
  const judgeMessage = submission?.judgeInfo?.message || "";

  if (status === 0 || status === undefined) {
    return { label: "等待中", message: judgeMessage, tone: "pending" as const };
  }
  if (status === 1) {
    return { label: "判题中", message: judgeMessage, tone: "pending" as const };
  }
  if (status === 2 && judgeMessage === "Accepted") {
    return { label: "通过", message: judgeMessage, tone: "passed" as const };
  }
  if (status === 2) {
    return { label: "未通过", message: judgeMessage, tone: "failed" as const };
  }
  if (status === 3) {
    return {
      label: "判题失败",
      message: judgeMessage,
      tone: "failed" as const,
    };
  }
  return { label: "未知状态", message: judgeMessage, tone: "failed" as const };
};

/** 没通过的提交出错的那个用例（全文），用例删了等情况抛出后端的说明 */
export const fetchSubmissionCase = async (
  submissionId: ApiId
): Promise<QuestionSubmitCaseVO> => {
  const response = await QuestionControllerService.getQuestionSubmitCase(
    toGeneratedApiId(submissionId)
  );
  if (response.code !== 0 || !response.data) {
    throw new Error(response.message || "下载用例失败");
  }
  return response.data;
};

/** 下载出错用例时 zip 里的文件：用例 N 的 N.in / N.out */
export const submissionCaseFiles = (failedCase: QuestionSubmitCaseVO) => {
  const number = failedCase.caseIndex ?? 1;
  const files = [
    { name: `${number}.in`, text: (failedCase.input ?? "") + "\n" },
  ];
  if (failedCase.expectedOutput) {
    files.push({
      name: `${number}.out`,
      text: failedCase.expectedOutput + "\n",
    });
  }
  return { number, files };
};
