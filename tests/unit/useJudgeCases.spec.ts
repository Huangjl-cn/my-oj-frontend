import type { Mock } from "vitest";

import { useJudgeCases } from "@/composables/useJudgeCases";
import { normalizeJudgeTypeOptions } from "@/services/questionJudgeCase";
import { QuestionJudgeCaseControllerService } from "../../generated";

vi.mock("../../generated", () => ({
  QuestionJudgeCaseControllerService: {
    getJudgeCase: vi.fn(),
    startStandardRun: vi.fn(),
    getStandardRun: vi.fn(),
  },
}));
vi.mock("@arco-design/web-vue/es/message", () => ({
  default: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

const service = QuestionJudgeCaseControllerService as unknown as {
  getJudgeCase: Mock;
  startStandardRun: Mock;
  getStandardRun: Mock;
};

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

const setup = () => {
  const definitions = {
    inputDefinitions: [
      { name: "nums", type: "INTEGER_ARRAY" },
      { name: "target", type: "INTEGER" },
    ],
    outputDefinition: { type: "INTEGER_ARRAY" },
  };
  const cases = useJudgeCases({
    questionId: () => "9",
    definitions: () => definitions,
    judgeConfig: () => ({ timeLimit: 1000 }),
    types: () => types,
  });
  cases.setStandard("python", "print(1)");
  return { cases, definitions };
};

describe("useJudgeCases", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.useRealTimers());

  it("loads small cases in full and big ones as previews", () => {
    const { cases } = setup();
    cases.load([
      {
        id: "1" as unknown as number,
        input: "[2,7,11,15]\n9",
        expectedOutput: "[0,1]",
        inputBytes: "13" as unknown as number,
        outputBytes: "5" as unknown as number,
        inputSource: "manual",
        outputSource: "standard",
        verified: true,
      },
      {
        id: "2" as unknown as number,
        inputPreview: "[1,2,3",
        inputBytes: "722000" as unknown as number,
        outputPreview: "[0,",
        outputBytes: "30000" as unknown as number,
        inputSource: "upload",
        outputSource: "upload",
      },
    ]);

    const [small, big] = cases.items;
    expect(cases.statusOf(small)).toEqual({ level: "ok", text: "与标程一致" });
    expect(big.inputLoaded).toBe(false);
    expect(cases.statusOf(big).text).toBe("未校验");
    // 加载了的用例按各参数的大小相加（不算行间的换行）
    expect(cases.summary.size).toBe(12 + 5 + 722000 + 30000);
    expect(cases.touched).toBe(false);
  });

  it("sends content only for new or changed cases", () => {
    const { cases } = setup();
    cases.load([
      {
        id: "1" as unknown as number,
        input: "[1]\n1",
        expectedOutput: "[0]",
        verified: true,
      },
      { id: "2" as unknown as number, input: "[2]\n2", expectedOutput: "[0]" },
    ]);
    cases.setValue(cases.items[1], 0, "[2, 3]");
    const added = cases.addCase();
    cases.setValue(added, 0, "[5]");
    cases.setValue(added, 1, "5");
    cases.setExpected(added, " [0] ");

    expect(cases.buildSaveCases()).toEqual([
      {
        id: "1",
        input: undefined,
        expectedOutput: undefined,
        inputSource: "manual",
        outputSource: "manual",
        verified: true,
      },
      {
        id: "2",
        input: "[2,3]\n2",
        expectedOutput: undefined,
        inputSource: "manual",
        outputSource: "manual",
        verified: false,
      },
      {
        id: undefined,
        input: "[5]\n5",
        expectedOutput: "[0]",
        inputSource: "manual",
        outputSource: "manual",
        verified: false,
      },
    ]);
    expect(cases.touched).toBe(true);
  });

  it("reports what is wrong with a case", () => {
    const { cases, definitions } = setup();
    const item = cases.addCase();
    expect(cases.items[0]).toBe(item);
    expect(cases.statusOf(item).text).toBe("nums 还没填");
    cases.setValue(item, 0, "[1, 2.5]");
    cases.setValue(item, 1, "3");
    cases.recheck(item);
    expect(cases.statusOf(item).text).toBe("nums：第 2 个元素 2.5 不是整数");
    cases.setValue(item, 0, "[1,2]");
    cases.recheck(item);
    expect(cases.statusOf(item)).toEqual({ level: "warn", text: "待生成" });

    definitions.inputDefinitions.push({ name: "k", type: "INTEGER" });
    cases.addParameter("INTEGER");
    expect(item.values).toEqual(["[1,2]", "3", "0"]);
    expect(cases.firstProblem()).toBe(item);
  });

  it("imports file pairs and flags wrong line counts", () => {
    const { cases } = setup();
    cases.importPairs(
      [
        {
          number: 1,
          input: { name: "1.in", text: "[1,2]\n3\n" },
          output: { name: "1.out", text: "[0,1]\n" },
        },
        { number: 2, input: { name: "2.in", text: "[1,2]\n" } },
      ],
      "replace"
    );

    expect(cases.items.map((item) => cases.statusOf(item).text)).toEqual([
      "未校验",
      "2.in 有 1 行，应为 2 行",
    ]);
    expect(cases.items[0].outputSource).toBe("upload");
  });

  it("loads the full text of a big case on demand", async () => {
    const { cases } = setup();
    cases.load([
      {
        id: "7" as unknown as number,
        inputPreview: "[1",
        inputBytes: 30000,
        outputPreview: "[0",
        outputBytes: 20,
      },
    ]);
    service.getJudgeCase.mockResolvedValue({
      code: 0,
      data: { input: "[1,2]\n3", expectedOutput: "[0,1]" },
    });

    expect(await cases.ensureLoaded(cases.items[0])).toBe(true);

    expect(service.getJudgeCase).toHaveBeenCalledWith("7");
    expect(cases.items[0].values).toEqual(["[1,2]", "3"]);
    expect(cases.buildSaveCases()[0].input).toBeUndefined();
  });

  it("fills expected outputs from the standard solution", async () => {
    vi.useFakeTimers();
    const { cases } = setup();
    const ok = cases.addCase();
    cases.setValue(ok, 0, "[2,7]");
    cases.setValue(ok, 1, "9");
    const failing = cases.addCase();
    cases.setValue(failing, 0, "[1]");
    cases.setValue(failing, 1, "1");
    cases.items.forEach((item) => cases.recheck(item));
    service.startStandardRun.mockResolvedValue({ code: 0, data: "task" });
    service.getStandardRun.mockResolvedValue({
      code: 0,
      data: {
        status: "done",
        maxTime: "12",
        results: [
          { key: ok.key, ok: true, output: "[0,1]" },
          { key: failing.key, ok: false, message: "超时" },
        ],
      },
    });

    const running = cases.generateEmpty();
    await vi.advanceTimersByTimeAsync(700);
    await running;

    const request = service.startStandardRun.mock.calls[0][0];
    expect(request.mode).toBe("generate");
    expect(request.cases.map((c: { input: string }) => c.input)).toEqual([
      "[2,7]\n9",
      "[1]\n1",
    ]);
    expect(ok.expected).toBe("[0,1]");
    expect(ok.outputSource).toBe("standard");
    expect(cases.statusOf(ok).text).toBe("与标程一致");
    expect(cases.statusOf(failing).text).toBe("标程超时");
    expect(cases.lastRun).toBe("生成了 1 个，1 个失败（用例 2） · 最长 12ms");

    cases.setStandard("python", "print(2)");
    cases.touchStandard();
    expect(cases.statusOf(ok).text).toBe("未校验");
  });

  it("shows the run as started right away and ignores repeated clicks", async () => {
    vi.useFakeTimers();
    const { cases } = setup();
    const item = cases.addCase();
    cases.setValue(item, 0, "[2,7]");
    cases.setValue(item, 1, "9");
    cases.recheck(item);
    let finishStart: (value: unknown) => void = () => undefined;
    service.startStandardRun.mockReturnValue(
      new Promise((resolve) => (finishStart = resolve))
    );
    service.getStandardRun.mockResolvedValue({
      code: 0,
      data: {
        status: "done",
        results: [{ key: item.key, ok: true, output: "[0,1]" }],
      },
    });

    const first = cases.generateAll();
    expect(cases.run.active).toBe(true);
    expect(cases.run.starting).toBe(true);
    expect(cases.run.uploadBytes).toBe(6);
    const second = cases.generateAll();
    await second;
    await vi.advanceTimersByTimeAsync(0);
    expect(service.startStandardRun).toHaveBeenCalledTimes(1);

    finishStart({ code: 0, data: "task" });
    await vi.advanceTimersByTimeAsync(700);
    await first;
    expect(cases.run.active).toBe(false);
    expect(item.expected).toBe("[0,1]");
  });

  it("lets the user try again when starting fails", async () => {
    vi.useFakeTimers();
    const { cases } = setup();
    const item = cases.addCase();
    cases.setValue(item, 0, "[2,7]");
    cases.setValue(item, 1, "9");
    cases.recheck(item);
    service.startStandardRun.mockResolvedValue({
      code: 40000,
      message: "标程太长",
    });

    const running = cases.generateAll();
    await vi.advanceTimersByTimeAsync(0);
    await running;

    expect(cases.run.active).toBe(false);
    expect(cases.run.starting).toBe(false);
  });

  it("copies a big case only once when clicked twice", async () => {
    const { cases } = setup();
    cases.load([
      {
        id: "7" as unknown as number,
        inputPreview: "[1",
        inputBytes: 30000,
        outputPreview: "[0",
        outputBytes: 20,
      },
    ]);
    service.getJudgeCase.mockResolvedValue({
      code: 0,
      data: { input: "[1,2]\n3", expectedOutput: "[0,1]" },
    });

    const [a, b] = await Promise.all([
      cases.copyCase(cases.items[0]),
      cases.copyCase(cases.items[0]),
    ]);

    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(cases.items).toHaveLength(2);
  });
});
