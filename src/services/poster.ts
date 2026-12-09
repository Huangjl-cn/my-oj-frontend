/**
 * 分享海报：做出一道题、刷完一个题单、学习统计，生成一张图下载或复制，发到站外。
 * 这里是不碰画布的部分（内容、二维码、折行、难度条、日历格子），画在 components/poster/drawPoster.ts。
 */
import { encode } from "uqr";

import { Difficulty, getDifficulty } from "@/utils/difficulty";
import {
  buildCalendarWeeks,
  CalendarCell,
  CalendarDay,
} from "@/utils/submitCalendar";

/** 海报上的二维码指向线上网站 */
export const SITE_ORIGIN = "https://myoj.space";

export type DifficultyCounts = { easy: number; medium: number; hard: number };

type PosterBase = {
  userName: string;
  /** 头像标识或地址（同 UserAvatar 的 avatar） */
  userAvatar?: string;
  date: Date;
};

export type SubmissionPoster = PosterBase & {
  kind: "submission";
  questionId: string;
  title: string;
  difficulty?: Difficulty;
  /** 话题标签（不含难度） */
  tags: string[];
  language: string;
  /** 用时 ms */
  time?: number;
  /** 内存 KB */
  memory?: number;
  /** 用时超过了百分之多少的同语言通过提交 */
  beatPercent?: number | null;
};

export type ListPoster = PosterBase & {
  kind: "list";
  listId: string;
  title: string;
  official: boolean;
  count: number;
  difficulty: DifficultyCounts;
};

export type StatsPoster = PosterBase & {
  kind: "stats";
  solved: number;
  difficulty: DifficultyCounts;
  activeDays: number;
  streak: number;
  /** 最擅长的几个标签 */
  tags: string[];
  /** 做题日历（有提交的日子） */
  days: CalendarDay[];
};

export type Poster = SubmissionPoster | ListPoster | StatsPoster;

/** 海报上的日历画几周 */
export const POSTER_CALENDAR_WEEKS = 26;

/** 二维码指向哪：题目页；官方题单；其他（自己的题单、战绩）别人打不开，指向首页 */
export const posterLink = (poster: Poster) => {
  if (poster.kind === "submission") {
    return `${SITE_ORIGIN}/problem/${poster.questionId}`;
  }
  if (poster.kind === "list" && poster.official) {
    return `${SITE_ORIGIN}/lists/${poster.listId}`;
  }
  return `${SITE_ORIGIN}/`;
};

export const posterCaption = (poster: Poster) =>
  poster.kind === "submission" ? "扫码做这道题" : "扫码来 MyOJ 刷题";

export const posterKicker = (poster: Poster) =>
  ({ submission: "通过", list: "刷完题单", stats: "做题战绩" }[poster.kind]);

const pad = (value: number) => String(value).padStart(2, "0");

/** 2026.12.09 */
export const posterDate = (date: Date) =>
  `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;

/** 下载的文件名：MyOJ-两数之和.png；文件名里不能有的字符换成空格 */
export const posterFileName = (poster: Poster) => {
  const name =
    poster.kind === "stats"
      ? `战绩-${posterDate(poster.date).replace(/\./g, "")}`
      : poster.title;
  const safe = name
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return `MyOJ-${safe || "海报"}.png`;
};

/** 二维码的格子（true 是深色），不带外边框 */
export const qrMatrix = (text: string): boolean[][] =>
  encode(text, { ecc: "M", border: 0 }).data;

/**
 * 按宽度折行：中文逐字断，英文单词和数字不拆开（单个太长的再按字断）；
 * 超过 maxLines 行时最后一行末尾换成「…」
 */
export const wrapLines = (
  text: string,
  maxWidth: number,
  measure: (value: string) => number,
  maxLines: number
): string[] => {
  const tokens = text.trim().match(/[A-Za-z0-9_.+#-]+|\s+|./gu) ?? [];
  const lines: string[] = [];
  let line = "";
  const push = () => {
    lines.push(line.trimEnd());
    line = "";
  };
  for (const token of tokens) {
    if (!line && /^\s+$/.test(token)) continue;
    if (measure(line + token) <= maxWidth) {
      line += token;
      continue;
    }
    if (line) push();
    if (/^\s+$/.test(token)) continue;
    if (measure(token) <= maxWidth) {
      line = token;
      continue;
    }
    for (const char of Array.from(token)) {
      if (line && measure(line + char) > maxWidth) push();
      line += char;
    }
  }
  if (line) push();
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && measure(`${last}…`) > maxWidth) {
    last = Array.from(last).slice(0, -1).join("");
  }
  kept[maxLines - 1] = `${last}…`;
  return kept;
};

/** 一组题按难度数一数（没写难度的不算） */
export const countDifficulty = (tagLists: string[][]): DifficultyCounts => {
  const counts: DifficultyCounts = { easy: 0, medium: 0, hard: 0 };
  for (const tags of tagLists) {
    const difficulty = getDifficulty(tags);
    if (difficulty) counts[difficulty] += 1;
  }
  return counts;
};

export type DifficultySegment = {
  key: Difficulty;
  count: number;
  /** 在整条里的起止（0～1） */
  from: number;
  to: number;
};

/** 难度条：按通过数分成简单、中等、困难三段，没有的不画 */
export const difficultySegments = (
  counts: DifficultyCounts
): DifficultySegment[] => {
  const keys: Difficulty[] = ["easy", "medium", "hard"];
  const total = keys.reduce((sum, key) => sum + Math.max(0, counts[key]), 0);
  if (total <= 0) return [];
  let start = 0;
  return keys
    .filter((key) => counts[key] > 0)
    .map((key) => {
      const from = start;
      start += counts[key] / total;
      return { key, count: counts[key], from, to: start };
    });
};

/** 海报上的日历：最近 26 周，最后一列是本周 */
export const posterCalendar = (days: CalendarDay[], today: Date) =>
  buildCalendarWeeks(days, today, POSTER_CALENDAR_WEEKS);

/**
 * 战绩卡片上的日历：分享时存了最近 84 天每天的提交次数（最后一天是分享那天），
 * 排成最近 12 周的格子，和学习统计页的日历一样
 */
export const cardCalendar = (
  calendarDays: number[],
  statsDate: string
): CalendarCell[][] => {
  const [year, month, day] = statsDate.split("-").map(Number);
  const end = new Date(year, month - 1, day);
  const days: CalendarDay[] = calendarDays.map((count, index) => {
    const date = new Date(
      year,
      month - 1,
      day - (calendarDays.length - 1 - index)
    );
    return {
      date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
        date.getDate()
      )}`,
      submitCount: count,
    };
  });
  return buildCalendarWeeks(days, end, 12);
};
