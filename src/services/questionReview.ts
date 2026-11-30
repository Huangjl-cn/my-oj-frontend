import { QuestionControllerService } from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";

/**
 * 题目审核：普通用户发的题先待审核，管理员通过后才进题库。
 * 接口说明见后端 docs/frontend/question-review.md。
 */

export type ReviewStatus = "pending" | "approved" | "rejected";

/** 后端的 reviewStatus：0 待审核 / 1 已通过 / 2 未通过 */
export const REVIEW_STATUS_VALUES: Record<ReviewStatus, number> = {
  pending: 0,
  approved: 1,
  rejected: 2,
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: "待审核",
  approved: "已通过",
  rejected: "未通过",
};

/** 没有这个字段的（旧数据、别人看到的题）都是已通过 */
export const reviewStatusOf = (value?: number | null): ReviewStatus => {
  if (value === REVIEW_STATUS_VALUES.pending) return "pending";
  if (value === REVIEW_STATUS_VALUES.rejected) return "rejected";
  return "approved";
};

/** 地址栏里的筛选（?review=pending）；不认识的当作全部 */
export const parseReviewFilter = (value: unknown): ReviewStatus | "all" =>
  value === "pending" || value === "approved" || value === "rejected"
    ? value
    : "all";

export const MAX_REJECT_MESSAGE_LENGTH = 200;

export class QuestionReviewError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuestionReviewError";
  }
}

const unwrap = <T>(
  response: { code?: number; data?: T; message?: string },
  fallback: string
): T => {
  if (response.code !== 0 || response.data == null) {
    throw new QuestionReviewError(response.message || fallback);
  }
  return response.data;
};

/** 通过，或者写上理由驳回 */
export const reviewQuestion = async (
  id: ApiId,
  approved: boolean,
  reason?: string
) => {
  const message = reason?.trim() ?? "";
  if (!approved && !message) throw new QuestionReviewError("写一下理由");
  if (message.length > MAX_REJECT_MESSAGE_LENGTH) {
    throw new QuestionReviewError(`理由最多 ${MAX_REJECT_MESSAGE_LENGTH} 个字`);
  }
  return unwrap(
    await QuestionControllerService.reviewQuestion({
      id: toGeneratedApiId(id),
      approved,
      message: approved ? undefined : message,
    }),
    approved ? "没有通过上" : "没有驳回上"
  );
};

export const countPendingReview = async () =>
  Number(
    unwrap(
      await QuestionControllerService.countPendingReview(),
      "待审核数没取到"
    )
  ) || 0;
