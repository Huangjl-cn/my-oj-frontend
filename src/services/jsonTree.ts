/**
 * 可以一层层展开的 JSON（JsonTree 组件用）：写法像浏览器控制台，键名能不加引号就不加。
 */

export type JsonTokenKind =
  | "key"
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "punct";

export type JsonToken = { text: string; kind: JsonTokenKind };

export type JsonChild = { key: string | null; value: unknown };

/** 对象和数组能展开，别的都是一个值 */
export const isJsonBranch = (
  value: unknown
): value is Record<string, unknown> | unknown[] =>
  typeof value === "object" && value !== null;

/** 子项：对象带键名，数组不带 */
export const jsonChildren = (value: unknown): JsonChild[] => {
  if (Array.isArray(value)) {
    return value.map((item) => ({ key: null, value: item }));
  }
  if (isJsonBranch(value)) {
    return Object.entries(value).map(([key, item]) => ({ key, value: item }));
  }
  return [];
};

const PLAIN_KEY = /^[A-Za-z_$][\w$]*$/;

export const formatJsonKey = (key: string) =>
  PLAIN_KEY.test(key) ? key : JSON.stringify(key);

export const jsonLeaf = (value: unknown): JsonToken => {
  switch (typeof value) {
    case "string":
      return { text: JSON.stringify(value), kind: "string" };
    case "number":
      return { text: String(value), kind: "number" };
    case "boolean":
      return { text: String(value), kind: "boolean" };
    default:
      return value == null
        ? { text: "null", kind: "null" }
        : { text: String(value), kind: "string" };
  }
};

export const jsonBrackets = (value: unknown): [string, string] =>
  Array.isArray(value) ? ["[", "]"] : ["{", "}"];

/**
 * 收起时那一行的预览：{questions: {type: "array", …}}，按颜色分好段。
 * 超过 max 个字就不往下拼了，页面上再按宽度省略。
 */
export const jsonPreview = (value: unknown, max = 160): JsonToken[] => {
  const tokens: JsonToken[] = [];
  let length = 0;
  const push = (token: JsonToken) => {
    tokens.push(token);
    length += token.text.length;
  };
  const walk = (item: unknown) => {
    if (length > max) return;
    if (!isJsonBranch(item)) {
      push(jsonLeaf(item));
      return;
    }
    const [open, close] = jsonBrackets(item);
    push({ text: open, kind: "punct" });
    jsonChildren(item).forEach((child, index) => {
      if (length > max) return;
      if (index) push({ text: ", ", kind: "punct" });
      if (child.key != null) {
        push({ text: formatJsonKey(child.key), kind: "key" });
        push({ text: ": ", kind: "punct" });
      }
      walk(child.value);
    });
    if (length <= max) push({ text: close, kind: "punct" });
  };
  walk(value);
  if (length > max) push({ text: "…", kind: "punct" });
  return tokens;
};
