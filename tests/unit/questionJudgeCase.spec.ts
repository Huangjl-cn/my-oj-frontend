import {
  buildJudgeCaseConfig,
  createJudgeCaseConfigDraft,
  normalizeJudgeTypeOptions,
  validateJudgeDefinitions,
} from "@/services/questionJudgeCase";

const types = normalizeJudgeTypeOptions([
  { value: "INTEGER", text: "整数", category: "SCALAR", dimensions: 0 },
  {
    value: "INTEGER_ARRAY",
    text: "整数数组",
    category: "ARRAY",
    dimensions: 1,
    elementType: "INTEGER",
  },
]);

describe("judge parameter definitions", () => {
  it("uses backend values while preserving display metadata", () => {
    expect(types.map(({ value, text }) => ({ value, text }))).toEqual([
      { value: "INTEGER", text: "整数" },
      { value: "INTEGER_ARRAY", text: "整数数组" },
    ]);
  });

  it("round-trips definitions without the draft keys", () => {
    const draft = createJudgeCaseConfigDraft(
      {
        inputDefinitions: [{ name: " nums ", type: "INTEGER_ARRAY" }],
        outputDefinition: { type: "INTEGER" },
      },
      types
    );

    expect(buildJudgeCaseConfig(draft)).toEqual({
      inputDefinitions: [{ name: "nums", type: "INTEGER_ARRAY" }],
      outputDefinition: { type: "INTEGER" },
    });
  });

  it("rejects missing, duplicate or unknown definitions", () => {
    const draft = (names: string[], type = "INTEGER") =>
      createJudgeCaseConfigDraft(
        {
          inputDefinitions: names.map((name) => ({ name, type })),
          outputDefinition: { type: "INTEGER" },
        },
        types
      );

    expect(validateJudgeDefinitions(draft([]), types)).toBe(
      "至少要有一个输入参数"
    );
    expect(validateJudgeDefinitions(draft(["a", "a"]), types)).toBe(
      "参数名不能重复"
    );
    expect(validateJudgeDefinitions(draft([" "]), types)).toBe(
      "参数名不能为空"
    );
    expect(validateJudgeDefinitions(draft(["a"], "LONG"), types)).toBe(
      "有不支持的类型"
    );
    expect(validateJudgeDefinitions(draft(["a", "b"]), types)).toBeUndefined();
  });
});
