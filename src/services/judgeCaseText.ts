import {
  getJudgeTypeOption,
  JudgeTypeOption,
} from "@/services/questionJudgeCase";

/**
 * 用例文本：一个值就是程序从标准输入读到的一行 JSON（字符串带引号）。
 * 这里检查一段文本是不是某个类型的值、出错时指出在哪，以及把值压成一行。
 */

export type ValueCheck = {
  state: "ok" | "empty" | "error";
  /** ok：摘要（如「整数数组 · 4 个元素」）；error：原因；empty：还没填 */
  message: string;
  /** UTF-8 字节数 */
  size: number;
  /** 表格里的简短计数，如「100,000 个」「300×300」 */
  count?: string;
};

/** 超过这么多字符的值不直接放进文本框，先显示摘要 */
export const BIG_TEXT_CHARS = 20_000;

const INT_MIN = -2147483648;
const INT_MAX = 2147483647;

export const byteLength = (text: string) => {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
};

export const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const formatCount = (n: number) => n.toLocaleString("zh-CN");

const clip = (text: string, max: number) =>
  text.length > max ? text.slice(0, max) + "…" : text;

const showValue = (value: unknown) => {
  const text = JSON.stringify(value);
  return text === undefined ? String(value) : clip(text, 24);
};

const scalarError = (value: unknown, type: string): string | null => {
  switch (type) {
    case "INTEGER":
      if (typeof value !== "number" || !Number.isInteger(value)) {
        return `${showValue(value)} 不是整数`;
      }
      return value < INT_MIN || value > INT_MAX
        ? `${showValue(value)} 超出 int 范围`
        : null;
    case "LONG":
      return (typeof value === "number" && Number.isInteger(value)) ||
        (typeof value === "string" && /^-?\d+$/.test(value))
        ? null
        : `${showValue(value)} 不是长整数`;
    case "DOUBLE":
      return typeof value === "number" ? null : `${showValue(value)} 不是数字`;
    case "BOOLEAN":
      return typeof value === "boolean"
        ? null
        : `${showValue(value)} 不是 true 或 false`;
    case "STRING":
      return typeof value === "string"
        ? null
        : `${showValue(value)} 不是字符串（要带双引号）`;
    default:
      return null;
  }
};

/**
 * 二叉树：和 LeetCode 一样按层序写成数组，空位写 null。从根开始数空位，每个节点带来左右两个空位，
 * 空位用完了还有节点就说明它没有父节点（比如 [1,null,null,2]）；末尾多写的 null 可以
 */
const treeError = (value: unknown): string | null => {
  if (!Array.isArray(value)) return "要写成数组，比如 [1,null,2,3]";
  if (value.length > 0 && value[0] === null)
    return "根节点不能是 null（空树写 []）";
  let slots = 1;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === null) {
      if (slots > 0) slots--;
      continue;
    }
    const error = scalarError(value[i], "INTEGER");
    if (error) return `第 ${i + 1} 个元素 ${error}`;
    if (slots === 0) {
      return `第 ${i + 1} 个元素没有父节点（前面的空位都用完了）`;
    }
    slots += 1; // 占一个空位，带来两个
  }
  return null;
};

const typeError = (value: unknown, option: JudgeTypeOption): string | null => {
  if (option.category === "TREE") return treeError(value);
  if (option.dimensions === 0) return scalarError(value, option.value);
  const element = option.elementType || "";
  if (!Array.isArray(value)) {
    if (option.dimensions > 1) return "要写成二维数组，比如 [[1,2],[3,4]]";
    return element === "STRING"
      ? '要写成数组，比如 ["a","b"]'
      : "要写成数组，比如 [1,2,3]";
  }
  if (option.dimensions === 1) {
    for (let i = 0; i < value.length; i++) {
      const error = scalarError(value[i], element);
      if (error) return `第 ${i + 1} 个元素 ${error}`;
    }
    return null;
  }
  for (let r = 0; r < value.length; r++) {
    const row = value[r];
    if (!Array.isArray(row)) return `第 ${r + 1} 行不是数组`;
    if (row.length !== value[0].length) {
      return `第 ${r + 1} 行有 ${row.length} 个元素，第 1 行有 ${
        value[0].length
      } 个`;
    }
    for (let c = 0; c < row.length; c++) {
      const error = scalarError(row[c], element);
      if (error) return `第 ${r + 1} 行第 ${c + 1} 个元素 ${error}`;
    }
  }
  return null;
};

export const lineColumnAt = (text: string, position: number) => {
  let line = 1;
  let column = 1;
  for (let i = 0; i < position && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      column = 1;
    } else {
      column++;
    }
  }
  return { line, column };
};

const NUMBER_TOKEN = /-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/y;

type JsonError = { position: number; message: string };

/** JSON.parse 失败后再扫一遍，找出第一个出错的位置和原因 */
export const findJsonError = (text: string): JsonError | null => {
  let i = 0;
  const quote = (ch?: string) => (ch === undefined ? "" : `「${ch}」`);
  const fail = (message: string): never => {
    throw { position: i, message } as JsonError;
  };
  const skipSpace = () => {
    while (i < text.length && " \t\n\r".includes(text[i])) i++;
  };
  const badChar = (expect: "value" | "separator") => {
    const ch = text[i];
    if (ch === undefined) {
      fail(expect === "value" ? "内容不完整，少了一个值" : "少了右括号 ]");
    }
    if (ch === "，") fail("用了中文逗号，要用英文逗号 ,");
    if (ch === "“" || ch === "”") fail('用了中文引号，要用英文双引号 "');
    if (ch === "'") fail("字符串要用双引号，不能用单引号");
    if (ch === "{") fail("不支持对象 {…}");
    fail(
      expect === "value"
        ? `这里应该是一个值，实际是${quote(ch)}`
        : `这里应该是逗号或 ]，实际是${quote(ch)}`
    );
  };
  const value = (): void => {
    skipSpace();
    const ch = text[i];
    if (ch === "[") {
      i++;
      skipSpace();
      if (text[i] === "]") {
        i++;
        return;
      }
      for (;;) {
        value();
        skipSpace();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "]") {
          i++;
          return;
        }
        badChar("separator");
      }
    }
    if (ch === '"') {
      i++;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === "\n") fail("字符串少了结束的双引号");
        i += text[i] === "\\" ? 2 : 1;
      }
      if (i >= text.length) fail("字符串少了结束的双引号");
      i++;
      return;
    }
    NUMBER_TOKEN.lastIndex = i;
    const number = NUMBER_TOKEN.exec(text);
    if (number && number[0]) {
      i += number[0].length;
      return;
    }
    for (const word of ["true", "false", "null"]) {
      if (text.startsWith(word, i)) {
        i += word.length;
        return;
      }
    }
    badChar("value");
  };
  try {
    value();
    skipSpace();
    if (i < text.length) fail(`前面已经是完整的值，后面多了${quote(text[i])}`);
    return null;
  } catch (error) {
    if (error && typeof (error as JsonError).position === "number") {
      return error as JsonError;
    }
    throw error;
  }
};

const jsonErrorMessage = (text: string, type: string) => {
  const trimmed = text.trim();
  if (type === "STRING" && !trimmed.startsWith('"')) {
    return '字符串要带双引号，比如 "abc"';
  }
  if (type === "STRING_ARRAY" && /^\[\s*[^\s"\]]/.test(trimmed)) {
    return '数组里的字符串要带双引号，比如 ["a","b"]';
  }
  if (type === "BOOLEAN" && /^(true|false)$/i.test(trimmed)) {
    return "布尔值写成小写的 true 或 false";
  }
  const found = findJsonError(text);
  if (!found) return "不是合法的 JSON";
  const { line, column } = lineColumnAt(text, found.position);
  const from = Math.max(0, found.position - 12);
  const near = text.slice(from, found.position + 12).replace(/\s+/g, " ");
  const context =
    text.length > 40 ? `（附近：${from > 0 ? "…" : ""}${near}…）` : "";
  return `第 ${line} 行第 ${column} 列：${found.message}${context}`;
};

const summarize = (
  value: unknown,
  option: JudgeTypeOption,
  size: number
): { message: string; count?: string } => {
  const sizeText = size > 1024 ? ` · ${formatSize(size)}` : "";
  if (option.value === "STRING") {
    const length = (value as string).length;
    return {
      message: `字符串 · 长度 ${formatCount(length)}${sizeText}`,
      count: `长度 ${formatCount(length)}`,
    };
  }
  if (option.dimensions === 0) return { message: option.text };
  const rows = value as unknown[];
  if (option.category === "LIST" || option.category === "TREE") {
    const nodes = rows.filter((item) => item !== null).length;
    return {
      message: `${option.text} · ${formatCount(nodes)} 个节点${sizeText}`,
      count: `${formatCount(nodes)} 个节点`,
    };
  }
  if (option.dimensions === 1) {
    return {
      message: `${option.text} · ${formatCount(rows.length)} 个元素${sizeText}`,
      count: `${formatCount(rows.length)} 个`,
    };
  }
  const columns = Array.isArray(rows[0]) ? (rows[0] as unknown[]).length : 0;
  return {
    message: `${option.text} · ${rows.length} 行 × ${columns} 列${sizeText}`,
    count: `${rows.length}×${columns}`,
  };
};

/** 检查一段文本是不是 type 类型的一个值 */
export const checkJudgeValue = (
  text: string,
  type: string,
  options: JudgeTypeOption[]
): ValueCheck => {
  const size = byteLength(text);
  if (!text.trim()) return { state: "empty", message: "还没填", size };
  const option = getJudgeTypeOption(type, options);
  if (!option) return { state: "error", message: "类型不存在", size };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { state: "error", message: jsonErrorMessage(text, type), size };
  }
  const error = typeError(value, option);
  if (error) return { state: "error", message: error, size };
  return { state: "ok", size, ...summarize(value, option, size) };
};

/** 去掉字符串外面的空白，一个值压成一行 */
export const minifyJson = (text: string) => {
  const parts: string[] = [];
  let start = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === " " || ch === "\n" || ch === "\r" || ch === "\t") {
      if (i > start) parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  if (start < text.length) parts.push(text.slice(start));
  return parts.join("");
};

/** 每个参数压成一行，拼成程序的标准输入（不含最后的换行） */
export const composeInput = (values: string[]) =>
  values.map((value) => minifyJson(value)).join("\n");

/** 标准输入拆回每个参数一行；空文本是零行 */
export const splitInputLines = (input: string) => {
  const text = input.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  return text === "" ? [] : text.split("\n");
};

/** 新加参数时已有用例里先填的值 */
export const defaultValueText = (type: string, options: JudgeTypeOption[]) => {
  const option = getJudgeTypeOption(type, options);
  if (!option) return "";
  if (option.dimensions > 0) return "[]";
  if (type === "BOOLEAN") return "false";
  if (type === "STRING") return '""';
  return "0";
};

const PLACEHOLDERS: Record<string, string> = {
  INTEGER: "比如 9",
  LONG: "比如 10000000000",
  DOUBLE: "比如 3.14",
  BOOLEAN: "true 或 false",
  STRING: '比如 "abc"',
  INTEGER_ARRAY: "比如 [2,7,11,15]",
  INTEGER_MATRIX: "比如 [[1,2],[3,4]]",
  STRING_ARRAY: '比如 ["a","b"]',
  LINKED_LIST: "比如 [1,2,3]",
  BINARY_TREE: "按层序写，空位写 null，比如 [1,null,2,3]",
};

export const placeholderFor = (type: string) => PLACEHOLDERS[type] ?? "";

/** 表格里的一行预览：换行压成空格，只取开头 */
export const previewText = (text: string, max = 60) => {
  const flat = text.slice(0, max * 2).replace(/\s*\n\s*/g, " ");
  return flat.length > max || text.length > max * 2
    ? flat.slice(0, max) + "…"
    : flat;
};
