/**
 * 题目反馈：做题的人说这道题哪里有问题（可以带截图），管理员处理后回一句。
 * 后端约定见后端仓库 docs/frontend/question-feedback.md
 */
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import { ChatUser, normalizeChatUser } from "@/services/chat";
import {
  QuestionFeedbackControllerService,
  QuestionFeedbackVO,
} from "../../generated";

export const FEEDBACK_TYPES = [
  { value: "statement", label: "题面" },
  { value: "case", label: "用例" },
  { value: "starter", label: "初始代码" },
  { value: "solution", label: "题解" },
  { value: "other", label: "其他" },
] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number]["value"];

export const FEEDBACK_CONTENT_MAX = 500;
export const FEEDBACK_REPLY_MAX = 200;
export const FEEDBACK_IMAGES_MAX = 3;

/** 0 待处理 / 1 已修复 / 2 不用改 */
export type FeedbackStatus = 0 | 1 | 2;

export const FEEDBACK_STATUS_TEXT: Record<FeedbackStatus, string> = {
  0: "待处理",
  1: "已修复",
  2: "不用改",
};

export type Feedback = {
  id: string;
  questionId: string;
  /** 管理员看时才有；题目删了为空 */
  questionTitle: string;
  type: string;
  typeText: string;
  content: string;
  images: string[];
  language: string;
  status: FeedbackStatus;
  reply: string;
  /** 管理员看时才有 */
  user: ChatUser | null;
  handlerName: string;
  questionPending: number;
  handleTime: string;
  createTime: string;
};

type Response<T> = { code?: number; data?: T; message?: string };

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) throw new Error(response.message || fallback);
  return response.data as T;
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

export const normalizeFeedback = (raw: QuestionFeedbackVO): Feedback => {
  const type = text(raw.type);
  return {
    id: text(raw.id),
    questionId: text(raw.questionId),
    questionTitle: text(raw.questionTitle),
    type,
    typeText:
      text(raw.typeText) ||
      FEEDBACK_TYPES.find((item) => item.value === type)?.label ||
      type,
    content: text(raw.content),
    images: (raw.images ?? []).map(String).filter(Boolean),
    language: text(raw.language),
    status: ([0, 1, 2] as const).find((value) => value === raw.status) ?? 0,
    reply: text(raw.reply),
    user: normalizeChatUser(raw.user),
    handlerName: text(raw.handlerName),
    questionPending: Math.max(0, Number(raw.questionPending) || 0),
    handleTime: text(raw.handleTime),
    createTime: text(raw.createTime),
  };
};

export type FeedbackDraft = {
  type: FeedbackType | "";
  content: string;
  images: string[];
};

/** 提交前检查：返回要提示的话，能提交时为空 */
export const feedbackProblem = (draft: FeedbackDraft) => {
  if (!draft.type) return "选一个类型";
  const content = draft.content.trim();
  if (!content) return "说说哪里有问题";
  if (content.length > FEEDBACK_CONTENT_MAX) {
    return `最多 ${FEEDBACK_CONTENT_MAX} 字`;
  }
  if (draft.images.length > FEEDBACK_IMAGES_MAX) {
    return `最多 ${FEEDBACK_IMAGES_MAX} 张截图`;
  }
  return "";
};

export const submitFeedback = async (
  questionId: ApiId,
  draft: FeedbackDraft,
  language?: string
) =>
  unwrap(
    await QuestionFeedbackControllerService.addQuestionFeedback({
      questionId: toGeneratedApiId(questionId),
      type: draft.type,
      content: draft.content.trim(),
      images: draft.images.length ? draft.images : undefined,
      language: language || undefined,
    }),
    "反馈失败"
  );

/** 我对这道题的反馈，新的在前 */
export const loadMyFeedback = async (questionId: ApiId) =>
  (
    unwrap(
      await QuestionFeedbackControllerService.listMyQuestionFeedback(
        toGeneratedApiId(questionId)
      ),
      "反馈没加载出来"
    ) ?? []
  ).map(normalizeFeedback);

// ===== 管理员 =====

export const loadFeedbackPage = async (
  status: FeedbackStatus,
  current: number,
  pageSize: number
) => {
  const page = unwrap(
    await QuestionFeedbackControllerService.listQuestionFeedback({
      status,
      current,
      pageSize,
    }),
    "反馈没加载出来"
  );
  return {
    records: (page?.records ?? []).map(normalizeFeedback),
    total: Math.max(0, Number(page?.total) || 0),
  };
};

export const handleFeedback = async (
  id: string,
  status: 1 | 2,
  reply: string,
  includeSameQuestion: boolean
) =>
  unwrap(
    await QuestionFeedbackControllerService.handleQuestionFeedback({
      id: toGeneratedApiId(id),
      status,
      reply: reply.trim() || undefined,
      includeSameQuestion,
    }),
    "处理失败"
  );

export const countPendingFeedback = async () =>
  Math.max(
    0,
    Number(
      unwrap(
        await QuestionFeedbackControllerService.countPendingQuestionFeedback(),
        "取不到待处理的反馈数"
      )
    ) || 0
  );
