import { effectScope, ref } from "vue";

import { useMySubmissions } from "@/composables/problem/useMySubmissions";
import {
  listMyQuestionSubmissions,
  requestMyQuestionSubmit,
} from "@/services/questionSubmit";
import type { Mock } from "vitest";

/** 刚交的、判完的直接改本地的列表，不整页重拉；判题结果条在等的那条，详情不再自己轮询 */

vi.mock("@/composables/useRealtime", () => ({
  onRealtime: () => () => undefined,
}));

vi.mock("@/services/questionSubmit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/questionSubmit")>()),
  listMyQuestionSubmissions: vi.fn(),
  requestMyQuestionSubmit: vi.fn(),
  getQuestionSubmitRank: vi.fn().mockResolvedValue(undefined),
}));

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe("my submissions on the problem page", () => {
  let scope: ReturnType<typeof effectScope>;

  beforeEach(() => {
    vi.useFakeTimers();
    scope = effectScope();
    (listMyQuestionSubmissions as Mock).mockReset().mockResolvedValue({
      code: 0,
      data: {
        total: 1,
        records: [{ id: 1, questionId: 9, language: "java", status: 2 }],
      },
    });
    (requestMyQuestionSubmit as Mock).mockReset();
  });

  afterEach(() => {
    scope.stop();
    vi.useRealTimers();
  });

  const make = (watched?: (id: unknown) => boolean) => {
    const submissions = scope.run(() =>
      useMySubmissions({ questionId: ref(9), watched })
    );
    if (!submissions) throw new Error("scope stopped");
    return submissions;
  };

  it("puts a new submission on top and fills in its result in place", async () => {
    const submissions = make();
    await submissions.load();

    submissions.trackSubmitted({ id: 2, questionId: 9, language: "cpp" });
    expect(submissions.items.value.map((item) => item.id)).toEqual([2, 1]);
    expect(submissions.items.value[0].status).toBe(0);
    expect(submissions.total.value).toBe(2);

    submissions.applyResult({
      id: 2,
      questionId: 9,
      language: "cpp",
      status: 2,
      judgeInfo: { message: "Accepted", time: 3, memory: 1024 },
      code: "int main() {}",
    });
    expect(submissions.items.value[0]).toMatchObject({
      id: 2,
      status: 2,
      judgeInfo: { message: "Accepted" },
    });
    expect(submissions.items.value[0]).not.toHaveProperty("code");
    expect(listMyQuestionSubmissions).toHaveBeenCalledTimes(1);
  });

  it("only touches the first page", async () => {
    const submissions = make();
    await submissions.load();
    submissions.changePage(2);
    await flush();
    const before = submissions.items.value.length;
    submissions.trackSubmitted({ id: 2 });
    expect(submissions.items.value).toHaveLength(before);
    expect(submissions.total.value).toBe(2);
  });

  it("leaves a submission the verdict bar is waiting for to the verdict bar", async () => {
    (requestMyQuestionSubmit as Mock).mockImplementation(() => ({
      promise: Promise.resolve({ id: 2, status: 1 }),
      cancel: vi.fn(),
    }));
    const submissions = make((id) => String(id) === "2");

    submissions.openTab({ id: 2 });
    await flush();
    expect(requestMyQuestionSubmit).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requestMyQuestionSubmit).toHaveBeenCalledTimes(1);

    // 判完由判题结果条送过来
    submissions.applyResult({
      id: 2,
      status: 2,
      judgeInfo: { message: "Accepted" },
    });
    expect(submissions.tabs.value[0].detail?.status).toBe(2);
  });
});
