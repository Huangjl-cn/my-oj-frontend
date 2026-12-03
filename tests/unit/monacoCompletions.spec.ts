import {
  completionWords,
  KEYWORDS,
} from "@/components/editor/monacoCompletions";

describe("editor completions", () => {
  const code = "int count = 0;\nfor (int i = 0; i < n; i++) count += i;\nretu";

  it("offers keywords and the words already in the code", () => {
    const result = completionWords("java", code, "retu");

    expect(result?.keywords).toBe(KEYWORDS.java);
    expect(result?.documentWords).toEqual(["count"]);
  });

  it("does not offer the word being typed, unless it is also used elsewhere", () => {
    expect(
      completionWords("java", "count = 1; cou", "cou")?.documentWords
    ).toEqual(["count"]);
    expect(
      completionWords("java", "total = 1; total", "total")?.documentWords
    ).toEqual(["total"]);
  });

  it("offers the list and tree nodes from the judge library", () => {
    for (const language of ["java", "cpp", "python"]) {
      expect(KEYWORDS[language]).toEqual(
        expect.arrayContaining([
          "ListNode",
          "TreeNode",
          "val",
          "next",
          "left",
          "right",
        ])
      );
    }
    expect(KEYWORDS.go).toEqual(
      expect.arrayContaining([
        "TreeNode",
        "Val",
        "Left",
        "Right",
        "Next",
        "UnmarshalTree",
      ])
    );
  });

  it("leaves JavaScript and unknown languages to others", () => {
    expect(completionWords("javascript", code, "")).toBeNull();
    expect(completionWords("plaintext", code, "")).toBeNull();
  });
});
