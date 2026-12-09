import type { ChatCardVO } from "../../generated";
import type { AppIconName } from "@/components/ui/icons";

/**
 * 聊天里的卡片（后端 /share/*，说明见后端仓库 docs/frontend/chat.md「分享」）：整理后端数据、
 * 每种卡片的名字和图标、做题状态的说法、谁能发什么、消息里的站内链接变卡片。不调接口，接口在 share.ts。
 */

export type CardType =
  | "question"
  | "solution"
  | "submission"
  | "note"
  | "list"
  | "stats";

export const CARD_TYPES: CardType[] = [
  "question",
  "solution",
  "submission",
  "note",
  "list",
  "stats",
];

export const CARD_META: Record<CardType, { label: string; icon: AppIconName }> =
  {
    question: { label: "题目", icon: "book" },
    solution: { label: "题解", icon: "bulb" },
    submission: { label: "提交", icon: "code" },
    note: { label: "笔记", icon: "notebook" },
    list: { label: "题单", icon: "list-checks" },
    stats: { label: "战绩", icon: "chart" },
  };

/** 笔记、题单要给对方开只读，只能发给好友 */
export const GRANTS_ACCESS: CardType[] = ["note", "list"];

export type QuestionStatus = "passed" | "failed" | "judging" | "";

export type ChatCard = {
  type: CardType;
  id: string;
  /** false：已失效（删了、收回了、不再是好友） */
  available: boolean;
  title: string;
  // 题目、题解
  tags: string[];
  submitNum: number;
  acceptedNum: number;
  viewerStatus: QuestionStatus;
  senderStatus: QuestionStatus;
  // 提交、笔记
  questionId: string;
  questionTitle: string;
  judgeResult: string;
  judgeText: string;
  language: string;
  time: number | null;
  memory: number | null;
  beatPercent: number | null;
  authorId: string;
  authorName: string;
  excerpt: string;
  updateTime: string;
  // 题单
  listType: string;
  questionCount: number;
  solvedCount: number;
  // 战绩
  solved: number;
  streak: number;
  weekSolved: number;
  weekSubmits: number;
  weekDays: number[];
  /** 按难度的通过数；2026-12 之前分享的没有 */
  solvedByDifficulty: { easy: number; medium: number; hard: number } | null;
  /** 分享那天 yyyy-MM-dd，日历的最后一天 */
  statsDate: string;
  /** 最近 84 天每天的提交次数（最后一天是 statsDate）；旧卡片为空 */
  calendarDays: number[];
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);

const count = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
};

const numberOrNull = (value: unknown) => {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const status = (value: unknown): QuestionStatus =>
  value === "passed" || value === "failed" || value === "judging" ? value : "";

export const isCardType = (value: unknown): value is CardType =>
  CARD_TYPES.includes(value as CardType);

export const normalizeChatCard = (
  raw?: ChatCardVO | null,
  fallbackType?: string
): ChatCard | null => {
  const type = raw?.type ?? fallbackType;
  if (!isCardType(type)) return null;
  return {
    type,
    id: text(raw?.id),
    available: raw?.available !== false,
    title: text(raw?.title),
    tags: (raw?.tags ?? []).map(String),
    submitNum: count(raw?.submitNum),
    acceptedNum: count(raw?.acceptedNum),
    viewerStatus: status(raw?.viewerStatus),
    senderStatus: status(raw?.senderStatus),
    questionId: text(raw?.questionId),
    questionTitle: text(raw?.questionTitle),
    judgeResult: text(raw?.judgeResult),
    judgeText: text(raw?.judgeText),
    language: text(raw?.language),
    time: numberOrNull(raw?.time),
    memory: numberOrNull(raw?.memory),
    beatPercent: numberOrNull(raw?.beatPercent),
    authorId: text(raw?.authorId),
    authorName: text(raw?.authorName),
    excerpt: text(raw?.excerpt),
    updateTime: text(raw?.updateTime),
    listType: text(raw?.listType),
    questionCount: count(raw?.questionCount),
    solvedCount: count(raw?.solvedCount),
    solved: count(raw?.solved),
    streak: count(raw?.streak),
    weekSolved: count(raw?.weekSolved),
    weekSubmits: count(raw?.weekSubmits),
    weekDays: (raw?.weekDays ?? []).map(count),
    solvedByDifficulty: raw?.solvedByDifficulty
      ? {
          easy: count(raw.solvedByDifficulty.easy),
          medium: count(raw.solvedByDifficulty.medium),
          hard: count(raw.solvedByDifficulty.hard),
        }
      : null,
    statsDate: /^\d{4}-\d{2}-\d{2}$/.test(text(raw?.statsDate))
      ? text(raw?.statsDate)
      : "",
    calendarDays: (raw?.calendarDays ?? []).map(count),
  };
};

/**
 * 点战绩卡片去哪：别人的去他主页的「和我比」，自己的去学习统计；不知道是谁的（很早的卡片）不能点
 */
export const statsCardLink = (card: ChatCard, myId?: string | null) => {
  if (!card.authorId) return "";
  return card.authorId === myId ? "/stats" : `/u/${card.authorId}?tab=compare`;
};

/** 会话列表里的摘要：[题目] 两数之和 */
export const cardPreview = (card: ChatCard | null, caption = "") => {
  if (!card) return "[卡片]";
  const label = `[${CARD_META[card.type].label}]`;
  const title =
    card.type === "stats" ? "" : card.title || card.questionTitle || "";
  return [label + (title ? ` ${title}` : ""), caption.trim()]
    .filter(Boolean)
    .join(" ");
};

// ===== 做题状态 =====

const STATUS_WORDS: Record<QuestionStatus, string> = {
  passed: "已通过",
  failed: "还没通过",
  judging: "判题中",
  "": "还没做",
};

/**
 * 题目卡片上两个人的状态：别人发的「小明已通过 · 你还没做」，两人都过了是「你也通过了」；
 * 自己发的只说自己
 */
export const questionStatusLine = (
  card: Pick<ChatCard, "viewerStatus" | "senderStatus">,
  fromMe: boolean,
  senderName: string
) => {
  const mine = `你${STATUS_WORDS[card.viewerStatus]}`;
  if (fromMe) return mine;
  const theirs = `${senderName}${STATUS_WORDS[card.senderStatus]}`;
  if (card.viewerStatus === "passed" && card.senderStatus === "passed") {
    return `${theirs} · 你也通过了`;
  }
  return `${theirs} · ${mine}`;
};

// ===== 谁能发什么 =====

/**
 * 在这个会话里能不能发这种卡片（和后端 ChatRules.cardRefusal 一样）：好友都能发；不是好友时笔记、题单不行，
 * 其他的要已经聊起来（open）或者是回复（request）；第一条只能是文字
 */
export const cardRefusal = (type: CardType, state: string): string => {
  if (state === "friend") return "";
  if (state === "blocked") return "已拉黑对方";
  if (state === "gone") return "对方的账号已注销";
  if (GRANTS_ACCESS.includes(type)) return "笔记和题单只能发给好友";
  if (state === "open" || state === "request") return "";
  return state === "waiting" ? "对方回复前只能发一条" : "第一条消息只能是文字";
};

// ===== 站内链接变卡片 =====

export type CardLink = { type: CardType; id: string; caption: string };

const URL_PATTERN = /https?:\/\/[^\s<>"'，。！？、）)]+/g;

/** 附言最多多少字（和后端一样） */
export const CAPTION_MAX = 200;

/**
 * 一条消息里只有一个本站的题目、题单或笔记链接时，发出去变成卡片，链接以外的字当附言；
 * 其他情况（没有、有多个、外站、附言太长）返回 null，照常发文字
 */
export const findCardLink = (
  content: string,
  origin: string
): CardLink | null => {
  const urls = content.match(URL_PATTERN) ?? [];
  if (urls.length !== 1) return null;
  let url: URL;
  try {
    url = new URL(urls[0]);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  const caption = content.replace(urls[0], " ").replace(/\s+/g, " ").trim();
  if (caption.length > CAPTION_MAX) return null;
  const problem = url.pathname.match(/^\/problem\/(\d+)\/?$/);
  if (problem) return { type: "question", id: problem[1], caption };
  const list = url.pathname.match(/^\/lists\/(\d+)\/?$/);
  if (list) return { type: "list", id: list[1], caption };
  const note = url.searchParams.get("id");
  if (/^\/notes\/?$/.test(url.pathname) && note && /^\d+$/.test(note)) {
    return { type: "note", id: note, caption };
  }
  return null;
};

// ===== 显示 =====

/** 通过率：0.42 → 42%，没人交过为空 */
export const acceptanceText = (
  card: Pick<ChatCard, "submitNum" | "acceptedNum">
) =>
  card.submitNum > 0
    ? `${Math.round((card.acceptedNum / card.submitNum) * 100)}%`
    : "";

/** 战绩卡片上最近 7 天的小柱子：每天的高度占比（0～1），全是 0 时都是 0 */
export const weekBars = (days: number[]) => {
  const values = Array.from({ length: 7 }, (_, index) => days[index] ?? 0);
  const max = Math.max(...values);
  return values.map((value) => (max > 0 ? value / max : 0));
};
