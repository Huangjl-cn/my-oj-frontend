import {
  NotificationControllerService,
  NotificationListVO,
  NotificationVO,
} from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import { ChatError } from "@/services/chat";
import { FEEDBACK_TYPES } from "@/services/feedback";

/**
 * 通知（后端 /notification/*，说明见后端仓库 docs/frontend/chat.md「通知」）：举报、题目反馈、
 * 题目审核的结果。后端只给 type + result 和快照，文字在这里拼。
 */

export type NoticeType = "feedback" | "report" | "review";

export type Notice = {
  id: string;
  type: NoticeType;
  result: string;
  refId: string;
  questionId: string;
  /** 反馈的类型；举报的是 message 还是 user */
  subType: string;
  /** 发通知时的题目名、被举报人的名字 */
  title: string;
  /** 管理员的回复、没通过的理由 */
  content: string;
  read: boolean;
  createTime: string;
};

export type NoticePage = {
  records: Notice[];
  hasMore: boolean;
  unread: number;
  /** 「通知」标为完成了（之后没有新通知） */
  done: boolean;
};

const TYPES: NoticeType[] = ["feedback", "report", "review"];

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

/** 认不出的种类（以后加的）不显示 */
export const normalizeNotice = (raw?: NotificationVO | null): Notice | null => {
  if (!raw || !TYPES.includes(raw.type as NoticeType)) return null;
  return {
    id: text(raw.id),
    type: raw.type as NoticeType,
    result: text(raw.result),
    refId: text(raw.refId),
    questionId: text(raw.questionId),
    subType: text(raw.subType),
    title: text(raw.title),
    content: text(raw.content),
    read: Boolean(raw.read),
    createTime: text(raw.createTime),
  };
};

export const normalizeNoticePage = (
  raw?: NotificationListVO | null
): NoticePage => ({
  records: (raw?.records ?? [])
    .map(normalizeNotice)
    .filter((item): item is Notice => item !== null),
  hasMore: Boolean(raw?.hasMore),
  unread: Math.max(0, Number(raw?.unread) || 0),
  done: Boolean(raw?.done),
});

export type NoticeTone = "success" | "danger" | "muted";

/** 一条通知怎么写：哪件事、结果（带颜色）、说的是谁 / 哪道题、管理员的话 */
export type NoticeView = {
  kind: string;
  outcome: string;
  tone: NoticeTone;
  subject: string;
  note: string;
};

const KINDS: Record<NoticeType, string> = {
  feedback: "题目反馈",
  report: "举报",
  review: "题目审核",
};

const OUTCOMES: Record<string, [string, NoticeTone]> = {
  "feedback:fixed": ["已修复", "success"],
  "feedback:declined": ["不用改", "muted"],
  "report:handled": ["已处理", "success"],
  "report:rejected": ["没有违规", "muted"],
  "review:approved": ["已通过", "success"],
  "review:rejected": ["没通过", "danger"],
  "review:removed": ["已下架", "danger"],
};

const quoted = (title: string, fallback: string) =>
  title ? `「${title}」` : fallback;

export const describeNotice = (notice: Notice): NoticeView => {
  const [outcome, tone] = OUTCOMES[`${notice.type}:${notice.result}`] ?? [
    "已处理",
    "muted",
  ];
  let subject = "";
  if (notice.type === "feedback") {
    const type = FEEDBACK_TYPES.find((item) => item.value === notice.subType);
    subject = `你反馈的${quoted(notice.title, "题目")}${
      type ? `（${type.label}）` : ""
    }`;
  } else if (notice.type === "report") {
    subject = `你举报的${quoted(notice.title, "对方")}的${
      notice.subType === "user" ? "资料" : "消息"
    }`;
  } else {
    subject = `你出的${quoted(notice.title, "题目")}`;
  }
  return {
    kind: KINDS[notice.type],
    outcome,
    tone,
    subject,
    note: notice.content,
  };
};

/** 消息列表里「通知」那一行的摘要 */
export const noticePreview = (notice: Notice | undefined) => {
  if (!notice) return "";
  const view = describeNotice(notice);
  return `${view.kind} · ${view.outcome}`;
};

/** 点一条通知去哪：反馈、审核去那道题；举报不跳 */
export const noticeLink = (notice: Notice) =>
  notice.questionId && notice.type !== "report"
    ? `/problem/${notice.questionId}`
    : "";

/** 搜索框：搜「通知」两个字，或者通知里的字（题目名、对方名字、结果、回复） */
export const noticeMatches = (notices: Notice[], word: string) => {
  const needle = word.trim().toLowerCase();
  if (!needle) return false;
  if ("通知".includes(needle)) return true;
  return notices.some((notice) => {
    const view = describeNotice(notice);
    return [view.kind, view.outcome, view.subject, view.note].some((part) =>
      part.toLowerCase().includes(needle)
    );
  });
};

/** 合并：按 id 去重，新的在前 */
export const mergeNotices = (current: Notice[], incoming: Notice[]) => {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()].sort((a, b) =>
    a.id.length !== b.id.length
      ? b.id.length - a.id.length
      : a.id < b.id
      ? 1
      : a.id > b.id
      ? -1
      : 0
  );
};

// ===== 接口 =====

type Response<T> = { code?: number; data?: T; message?: string };

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) {
    throw new ChatError(response.message || fallback, response.code);
  }
  return response.data as T;
};

export const PAGE_SIZE = 20;

export const fetchNotices = async (beforeId?: ApiId) =>
  normalizeNoticePage(
    unwrap(
      await NotificationControllerService.listNotifications(
        beforeId ? toGeneratedApiId(beforeId) : undefined,
        PAGE_SIZE
      ),
      "通知加载失败"
    )
  );

export const markNoticesRead = async () =>
  unwrap(
    await NotificationControllerService.markNotificationsRead(),
    "设置失败"
  );

export const setNoticesDone = async (done: boolean) =>
  unwrap(
    await NotificationControllerService.setNotificationsDone({ done }),
    "设置失败"
  );
