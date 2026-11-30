import { normalizeLineDiff, sumLineDiffs } from "@/services/lineDiff";

describe("line diff", () => {
  it("keeps the counts and the lines it understands", () => {
    expect(
      normalizeLineDiff({
        added: 1,
        removed: 1,
        truncated: true,
        lines: [
          { type: "keep", oldLine: 7, newLine: 7, text: "a" },
          { type: "gap", oldLine: null, newLine: null, text: null },
          { type: "del", oldLine: 9, newLine: null, text: "b" },
          { type: "add", oldLine: null, newLine: 9, text: "c" },
          { type: "moved", text: "d" },
          null,
        ],
      })
    ).toEqual({
      added: 1,
      removed: 1,
      truncated: true,
      lines: [
        { type: "keep", oldLine: 7, newLine: 7, text: "a" },
        { type: "gap", oldLine: null, newLine: null, text: "" },
        { type: "del", oldLine: 9, newLine: null, text: "b" },
        { type: "add", oldLine: null, newLine: 9, text: "c" },
      ],
    });
  });

  it("gives null for old messages without a diff", () => {
    expect(normalizeLineDiff(undefined)).toBeNull();
    expect(normalizeLineDiff({ lines: [] })).toBeNull();
    expect(normalizeLineDiff({ added: -1, removed: 0 })).toBeNull();
  });

  it("adds up several diffs only when all of them are known", () => {
    const diff = (added: number, removed: number) => ({
      added,
      removed,
      truncated: false,
      lines: [],
    });

    expect(sumLineDiffs([diff(1, 2), diff(3, 0)])).toEqual({
      added: 4,
      removed: 2,
    });
    expect(sumLineDiffs([diff(1, 2), null])).toBeNull();
    expect(sumLineDiffs([])).toBeNull();
  });
});
