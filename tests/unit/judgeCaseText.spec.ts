import {
  byteLength,
  checkJudgeValue,
  composeInput,
  defaultValueText,
  findJsonError,
  minifyJson,
  previewText,
  splitInputLines,
} from "@/services/judgeCaseText";
import { normalizeJudgeTypeOptions } from "@/services/questionJudgeCase";

const types = normalizeJudgeTypeOptions([
  { value: "INTEGER", text: "整数", category: "SCALAR", dimensions: 0 },
  { value: "LONG", text: "长整数", category: "SCALAR", dimensions: 0 },
  { value: "BOOLEAN", text: "布尔值", category: "SCALAR", dimensions: 0 },
  { value: "STRING", text: "字符串", category: "SCALAR", dimensions: 0 },
  {
    value: "INTEGER_ARRAY",
    text: "整数数组",
    category: "ARRAY",
    dimensions: 1,
    elementType: "INTEGER",
  },
  {
    value: "INTEGER_MATRIX",
    text: "二维整数数组",
    category: "ARRAY",
    dimensions: 2,
    elementType: "INTEGER",
  },
  {
    value: "STRING_ARRAY",
    text: "字符串数组",
    category: "ARRAY",
    dimensions: 1,
    elementType: "STRING",
  },
  {
    value: "LINKED_LIST",
    text: "链表",
    category: "LIST",
    dimensions: 1,
    elementType: "INTEGER",
  },
  {
    value: "BINARY_TREE",
    text: "二叉树",
    category: "TREE",
    dimensions: 1,
    elementType: "INTEGER",
  },
]);

const check = (text: string, type: string) =>
  checkJudgeValue(text, type, types);

describe("judge case text", () => {
  it("summarizes valid values", () => {
    expect(check("[2,7,11,15]", "INTEGER_ARRAY")).toMatchObject({
      state: "ok",
      message: "整数数组 · 4 个元素",
      count: "4 个",
    });
    expect(check("[[1,2],\n [3,4]]", "INTEGER_MATRIX").message).toBe(
      "二维整数数组 · 2 行 × 2 列"
    );
    expect(check('"()"', "STRING").message).toBe("字符串 · 长度 2");
    expect(check("9007199254740993", "LONG").state).toBe("ok");
    expect(check("", "INTEGER")).toMatchObject({ state: "empty" });
  });

  it("explains type errors", () => {
    expect(check("[1, 2, 3.5]", "INTEGER_ARRAY").message).toBe(
      "第 3 个元素 3.5 不是整数"
    );
    expect(check("[[1,2],[3]]", "INTEGER_MATRIX").message).toBe(
      "第 2 行有 1 个元素，第 1 行有 2 个"
    );
    expect(check("3000000000", "INTEGER").message).toBe(
      "3000000000 超出 int 范围"
    );
    expect(check("9", "INTEGER_ARRAY").message).toBe(
      "要写成数组，比如 [1,2,3]"
    );
  });

  it("checks lists and trees like LeetCode", () => {
    expect(check("[1,2,3]", "LINKED_LIST")).toMatchObject({
      state: "ok",
      message: "链表 · 3 个节点",
    });
    expect(check("[1,null]", "LINKED_LIST").message).toBe(
      "第 2 个元素 null 不是整数"
    );
    expect(check("[1,null,2,3]", "BINARY_TREE")).toMatchObject({
      state: "ok",
      message: "二叉树 · 3 个节点",
    });
    expect(check("[]", "BINARY_TREE").state).toBe("ok");
    // 末尾多写的 null 可以
    expect(check("[1,null,2,null,null,null]", "BINARY_TREE").state).toBe("ok");
    expect(check("[null]", "BINARY_TREE").message).toBe(
      "根节点不能是 null（空树写 []）"
    );
    expect(check("[1,null,null,2]", "BINARY_TREE").message).toBe(
      "第 4 个元素没有父节点（前面的空位都用完了）"
    );
    expect(check('[1,"x"]', "BINARY_TREE").message).toBe(
      '第 2 个元素 "x" 不是整数'
    );
    expect(check("1", "BINARY_TREE").message).toBe(
      "要写成数组，比如 [1,null,2,3]"
    );
    expect(defaultValueText("BINARY_TREE", types)).toBe("[]");
  });

  it("points at JSON syntax errors", () => {
    expect(check("()", "STRING").message).toBe('字符串要带双引号，比如 "abc"');
    expect(check("[a,b]", "STRING_ARRAY").message).toBe(
      '数组里的字符串要带双引号，比如 ["a","b"]'
    );
    expect(check("True", "BOOLEAN").message).toBe(
      "布尔值写成小写的 true 或 false"
    );
    expect(check("[1,2\n,,3]", "INTEGER_ARRAY").message).toBe(
      "第 2 行第 2 列：这里应该是一个值，实际是「,」"
    );
    expect(check("[1，2]", "INTEGER_ARRAY").message).toBe(
      "第 1 行第 3 列：用了中文逗号，要用英文逗号 ,"
    );
    expect(check("[1,2", "INTEGER_ARRAY").message).toBe(
      "第 1 行第 5 列：少了右括号 ]"
    );
    expect(findJsonError("9 10")?.message).toBe(
      "前面已经是完整的值，后面多了「1」"
    );
    expect(findJsonError("[1,2]")).toBeNull();
  });

  it("shows where a big value breaks", () => {
    const big =
      "[" + Array.from({ length: 50000 }, (_, i) => i).join(",") + "]";
    const broken = big.slice(0, 100000) + ",," + big.slice(100001);

    expect(check(broken, "INTEGER_ARRAY").message).toMatch(
      /^第 1 行第 100002 列：这里应该是一个值，实际是「,」（附近：…/
    );
  });

  it("composes and splits standard input", () => {
    expect(minifyJson('[ "a b" ,\n "c" ]')).toBe('["a b","c"]');
    expect(composeInput(["[1, 2]", " 9 "])).toBe("[1,2]\n9");
    expect(splitInputLines("[1,2]\r\n9\r\n\n")).toEqual(["[1,2]", "9"]);
    expect(splitInputLines("")).toEqual([]);
  });

  it("has defaults and helpers", () => {
    expect(defaultValueText("INTEGER_ARRAY", types)).toBe("[]");
    expect(defaultValueText("STRING", types)).toBe('""');
    expect(defaultValueText("BOOLEAN", types)).toBe("false");
    expect(byteLength("a中")).toBe(4);
    expect(previewText("[1,\n2]")).toBe("[1, 2]");
    expect(previewText("x".repeat(100), 10)).toBe("xxxxxxxxxx…");
  });
});
