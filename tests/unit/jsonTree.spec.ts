import {
  formatJsonKey,
  isJsonBranch,
  jsonBrackets,
  jsonChildren,
  jsonLeaf,
  jsonPreview,
} from "@/services/jsonTree";

const text = (value: unknown, max?: number) =>
  jsonPreview(value, max)
    .map((token) => token.text)
    .join("");

describe("json tree", () => {
  it("tells objects and arrays from single values", () => {
    expect(isJsonBranch({})).toBe(true);
    expect(isJsonBranch([])).toBe(true);
    expect(isJsonBranch(null)).toBe(false);
    expect(isJsonBranch("x")).toBe(false);
    expect(jsonBrackets([1])).toEqual(["[", "]"]);
    expect(jsonBrackets({ a: 1 })).toEqual(["{", "}"]);
  });

  it("lists children with keys for objects and without for arrays", () => {
    expect(jsonChildren({ type: "object", required: ["a"] })).toEqual([
      { key: "type", value: "object" },
      { key: "required", value: ["a"] },
    ]);
    expect(jsonChildren(["a", "b"])).toEqual([
      { key: null, value: "a" },
      { key: null, value: "b" },
    ]);
    expect(jsonChildren("x")).toEqual([]);
  });

  it("quotes keys only when they need it and colors values by type", () => {
    expect(formatJsonKey("noteId")).toBe("noteId");
    expect(formatJsonKey("note id")).toBe('"note id"');
    expect(jsonLeaf("对")).toEqual({ text: '"对"', kind: "string" });
    expect(jsonLeaf(3)).toEqual({ text: "3", kind: "number" });
    expect(jsonLeaf(false)).toEqual({ text: "false", kind: "boolean" });
    expect(jsonLeaf(null)).toEqual({ text: "null", kind: "null" });
  });

  it("previews a collapsed value on one line like the browser console", () => {
    const schema = {
      questions: { type: "array", description: "要问的问题" },
    };
    expect(text(schema)).toBe(
      '{questions: {type: "array", description: "要问的问题"}}'
    );
    expect(text(["questions"])).toBe('["questions"]');
    expect(jsonPreview({ a: 1 })).toEqual([
      { text: "{", kind: "punct" },
      { text: "a", kind: "key" },
      { text: ": ", kind: "punct" },
      { text: "1", kind: "number" },
      { text: "}", kind: "punct" },
    ]);
  });

  it("stops building a long preview and marks it cut", () => {
    const long = { a: "x".repeat(30), b: "y".repeat(30), c: "z" };
    const preview = text(long, 20);
    expect(preview.endsWith("…")).toBe(true);
    expect(preview).not.toContain("c: ");
    expect(text({ a: 1 }, 20).endsWith("…")).toBe(false);
  });
});
