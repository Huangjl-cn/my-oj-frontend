import { UserControllerService, UserHomeVO } from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";
import { ChatError } from "@/services/chat";
import { normalizeCard, UserCard } from "@/services/friend";
import { Difficulty, getDifficulty } from "@/utils/difficulty";
import type { CalendarDay } from "@/utils/submitCalendar";

/**
 * 个人主页（后端 /user/home、/user/home/compare）：资料和关系、做题记录（对方关了只给自己看）、
 * 出的题、和我比。规则见后端仓库 AGENTS.md「个人主页」
 */

type Counts = Record<Difficulty, number> & { all: number };

export type SolvedRecord = {
  total: Counts;
  solved: Counts;
  calendar: CalendarDay[];
  activeDays: number;
  streak: number;
  tags: { tag: string; solved: number }[];
  languages: { name: string; solved: number }[];
  recentSolved: {
    questionId: string;
    title: string;
    difficulty?: Difficulty;
    solvedTime: string;
    languageName: string;
  }[];
};

export type UserHome = {
  banned: boolean;
  card: UserCard | null;
  createTime: string;
  /** 他公开了做题记录 */
  recordPublic: boolean;
  authoredCount: number;
  /** 没公开、又不是自己时为空 */
  record: SolvedRecord | null;
  /** 和我比的三个数；看自己、或他没公开时为空 */
  compare: { both: number; theirs: number; mine: number } | null;
};

const text = (value: unknown) =>
  value === undefined || value === null ? "" : String(value);
const count = (value: unknown) => Math.max(0, Number(value) || 0);

const counts = (raw?: {
  all?: number;
  easy?: number;
  medium?: number;
  hard?: number;
}): Counts => ({
  all: count(raw?.all),
  easy: count(raw?.easy),
  medium: count(raw?.medium),
  hard: count(raw?.hard),
});

export const normalizeHome = (raw: UserHomeVO): UserHome => {
  const record = raw.record;
  return {
    banned: Boolean(raw.banned),
    card: raw.card ? normalizeCard(raw.card) : null,
    createTime: text(raw.createTime),
    recordPublic: raw.recordPublic !== false,
    authoredCount: count(raw.authoredCount),
    record: record
      ? {
          total: counts(record.total),
          solved: counts(record.solved),
          calendar: record.calendar?.days ?? [],
          activeDays: count(record.activeDays),
          streak: count(record.streak),
          tags: (record.tags ?? []).map((tag) => ({
            tag: text(tag.tag),
            solved: count(tag.solved),
          })),
          languages: (record.languages ?? []).map((language) => ({
            name: text(language.languageName) || text(language.language),
            solved: count(language.solvedCount),
          })),
          recentSolved: (record.recentSolved ?? []).map((item) => ({
            questionId: text(item.questionId),
            title: text(item.title),
            difficulty: getDifficulty(item.tags),
            solvedTime: text(item.solvedTime),
            languageName: text(item.languageName),
          })),
        }
      : null,
    compare:
      raw.bothSolved === undefined || raw.bothSolved === null
        ? null
        : {
            both: count(raw.bothSolved),
            theirs: count(raw.theirsOnly),
            mine: count(raw.mineOnly),
          },
  };
};

type Response<T> = { code?: number; data?: T; message?: string };

const unwrap = <T>(response: Response<T>, fallback: string): T => {
  if (response.code !== 0) {
    throw new ChatError(response.message || fallback, response.code);
  }
  return response.data as T;
};

export const loadUserHome = async (userId: ApiId) =>
  normalizeHome(
    unwrap(
      await UserControllerService.getUserHome(toGeneratedApiId(userId)),
      "主页没加载出来"
    )
  );

/** both 都通过 / theirs 他过了我还没过 / mine 我过了他还没过 */
export type CompareKind = "both" | "theirs" | "mine";

export type CompareQuestion = {
  questionId: string;
  title: string;
  difficulty?: Difficulty;
  submitNum: number;
  acceptedNum: number;
  /** passed / failed / judging / 空（没做过） */
  myStatus: string;
};

export const loadCompare = async (
  userId: ApiId,
  kind: CompareKind,
  current: number,
  pageSize: number
) => {
  const page = unwrap(
    await UserControllerService.compareUserSolved(
      toGeneratedApiId(userId),
      kind,
      current,
      pageSize
    ),
    "没加载出来"
  );
  return {
    total: count(page?.total),
    records: (page?.records ?? []).map(
      (item): CompareQuestion => ({
        questionId: text(item.questionId),
        title: text(item.title),
        difficulty: getDifficulty(item.tags),
        submitNum: count(item.submitNum),
        acceptedNum: count(item.acceptedNum),
        myStatus: text(item.myStatus),
      })
    ),
  };
};

/** 主页上的「几天前」：今天、昨天、3 天前、12月3日 */
export const formatSolvedTime = (value: string, now = new Date()) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(date)) / 86_400_000);
  if (diff <= 0) return "今天";
  if (diff === 1) return "昨天";
  if (diff < 30) return `${diff} 天前`;
  return date.getFullYear() === now.getFullYear()
    ? `${date.getMonth() + 1}月${date.getDate()}日`
    : `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
};
