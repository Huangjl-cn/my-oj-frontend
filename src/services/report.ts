import { ChatReportControllerService, ChatReportVO } from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import {
  ChatError,
  ChatMessage,
  ChatUser,
  normalizeChatUser,
  normalizeMessage,
} from "@/services/chat";

/**
 * 举报（后端 /chat/report）和管理员处理（/chat/admin/report/*）。规则见后端仓库 AGENTS.md「举报」
 */

export const REPORT_REASONS = [
  { value: "harass", label: "骚扰" },
  { value: "ad", label: "广告" },
  { value: "improper", label: "不当内容" },
  { value: "other", label: "其他" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export const REPORT_DETAIL_MAX = 200;

/** 举报一条消息，或者一个人的资料（昵称、头像、简介） */
export type ReportTarget =
  | { kind: "message"; messageId: string; name: string }
  | { kind: "user"; userId: string; name: string };

type Response<T> = { code?: number; data?: T; message?: string };

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) {
    throw new ChatError(response.message || fallback, response.code);
  }
  return response.data as T;
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

export const submitReport = async (
  target: ReportTarget,
  reason: ReportReason,
  detail: string,
  block: boolean
) =>
  unwrap(
    await ChatReportControllerService.reportChat({
      messageId:
        target.kind === "message"
          ? toGeneratedApiId(target.messageId)
          : undefined,
      userId:
        target.kind === "user" ? toGeneratedApiId(target.userId) : undefined,
      reason,
      detail: detail.trim() || undefined,
      block,
    }),
    "举报失败"
  );

// ===== 管理员 =====

/** 0 待处理 / 1 已处理 / 2 驳回 */
export type ReportStatus = 0 | 1 | 2;

export type Report = {
  id: string;
  targetType: "message" | "user";
  reason: string;
  reasonText: string;
  detail: string;
  status: ReportStatus;
  /** delete、clear、mute、ban 逗号分隔；reject 驳回；together 和别的一起结掉 */
  result: string[];
  reporter: ChatUser | null;
  target: ChatUser | null;
  targetUserId: string;
  /** 举报时的消息 */
  message: ChatMessage | null;
  /** 举报时的资料 */
  profile: ChatUser | null;
  targetPending: number;
  targetReporters: number;
  handlerName: string;
  handleTime: string;
  createTime: string;
  /** 单独取一条时才有：前后几条消息、被举报过几次、禁止私信到什么时候 */
  context: ChatMessage[];
  targetTotal: number;
  targetMutedUntil: string;
};

export const normalizeReport = (raw: ChatReportVO): Report => ({
  id: text(raw.id),
  targetType: raw.targetType === "user" ? "user" : "message",
  reason: text(raw.reason),
  reasonText: text(raw.reasonText) || text(raw.reason),
  detail: text(raw.detail),
  status: ([0, 1, 2] as const).find((value) => value === raw.status) ?? 0,
  result: text(raw.result).split(",").filter(Boolean),
  reporter: normalizeChatUser(raw.reporter),
  target: normalizeChatUser(raw.target),
  targetUserId: text(raw.targetUserId),
  message: raw.message ? normalizeMessage(raw.message) : null,
  profile: raw.profile
    ? {
        id: text(raw.profile.id),
        userName: text(raw.profile.userName),
        userAvatar: text(raw.profile.userAvatar),
        userProfile: text(raw.profile.userProfile),
        userRole: "",
      }
    : null,
  targetPending: Math.max(0, Number(raw.targetPending) || 0),
  targetReporters: Math.max(0, Number(raw.targetReporters) || 0),
  handlerName: text(raw.handlerName),
  handleTime: text(raw.handleTime),
  createTime: text(raw.createTime),
  context: (raw.context ?? []).map(normalizeMessage),
  targetTotal: Math.max(0, Number(raw.targetTotal) || 0),
  targetMutedUntil: text(raw.targetMutedUntil),
});

const RESULT_TEXT: Record<string, string> = {
  delete: "删了消息",
  clear: "清空资料",
  mute: "禁止私信",
  ban: "封号",
  reject: "驳回",
  together: "一起处理",
};

/** 处理结果的中文：「删了消息、禁止私信」 */
export const resultText = (result: string[]) =>
  result.map((item) => RESULT_TEXT[item] ?? item).join("、");

export const loadReports = async (
  status: ReportStatus,
  current: number,
  pageSize: number
) => {
  const page = unwrap(
    await ChatReportControllerService.listChatReports({
      status,
      current,
      pageSize,
    }),
    "举报加载失败"
  );
  return {
    total: Number(page?.total) || 0,
    records: (page?.records ?? []).map(normalizeReport),
  };
};

export const loadReport = async (id: ApiId) =>
  normalizeReport(
    unwrap(
      await ChatReportControllerService.getChatReport(toGeneratedApiId(id)),
      "举报加载失败"
    )
  );

export type ReportPenalty = "none" | "mute" | "ban";

export const handleReport = async (
  id: ApiId,
  decision: {
    reject: boolean;
    deleteMessage?: boolean;
    clearProfile?: boolean;
    penalty?: ReportPenalty;
    includeOthers?: boolean;
  }
) =>
  unwrap(
    await ChatReportControllerService.handleChatReport({
      id: toGeneratedApiId(id),
      ...decision,
    }),
    "处理失败"
  );

export const countPendingReports = async () =>
  Number(
    unwrap(
      await ChatReportControllerService.countPendingChatReports(),
      "待处理数没取到"
    )
  ) || 0;
