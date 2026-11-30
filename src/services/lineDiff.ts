/**
 * 按行比较的结果（后端 companion/diff/LineDiff 算好的）：鸭鸭的代码修改和笔记提议都带着，用来显示 +3 −2 和逐行改动。
 * 旧消息没有，解析不了时返回 null，界面上就不显示行数。
 */

export type DiffLineType = "keep" | "del" | "add" | "gap";

export interface DiffLine {
  type: DiffLineType;
  /** 改之前的行号（加上的行和 gap 没有） */
  oldLine: number | null;
  /** 改之后的行号（删掉的行和 gap 没有） */
  newLine: number | null;
  text: string;
}

export interface LineDiff {
  added: number;
  removed: number;
  lines: DiffLine[];
  /** 逐行改动太长，后端只留了前面一部分 */
  truncated: boolean;
}

const LINE_TYPES: DiffLineType[] = ["keep", "del", "add", "gap"];

const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;

const lineNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const normalizeLine = (value: unknown): DiffLine | null => {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const type = LINE_TYPES.find((item) => item === raw.type);
  if (!type) return null;
  return {
    type,
    oldLine: lineNumber(raw.oldLine),
    newLine: lineNumber(raw.newLine),
    text: typeof raw.text === "string" ? raw.text : "",
  };
};

export const normalizeLineDiff = (value: unknown): LineDiff | null => {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const added = count(raw.added);
  const removed = count(raw.removed);
  if (added === null || removed === null) return null;
  return {
    added,
    removed,
    lines: (Array.isArray(raw.lines) ? raw.lines : [])
      .map(normalizeLine)
      .filter((line): line is DiffLine => line !== null),
    truncated: raw.truncated === true,
  };
};

/** 几处修改的行数加起来；有一处没有比较结果就返回 null（旧消息） */
export const sumLineDiffs = (diffs: (LineDiff | null)[]) => {
  if (!diffs.length || diffs.some((diff) => diff === null)) return null;
  return (diffs as LineDiff[]).reduce(
    (total, diff) => ({
      added: total.added + diff.added,
      removed: total.removed + diff.removed,
    }),
    { added: 0, removed: 0 }
  );
};
