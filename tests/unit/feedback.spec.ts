import { feedbackProblem, normalizeFeedback } from "@/services/feedback";

describe("question feedback", () => {
  it("asks for a type and a few words before sending", () => {
    expect(feedbackProblem({ type: "", content: "x", images: [] })).toBe(
      "选一个类型"
    );
    expect(feedbackProblem({ type: "case", content: "  ", images: [] })).toBe(
      "说说哪里有问题"
    );
    expect(
      feedbackProblem({ type: "case", content: "字".repeat(501), images: [] })
    ).toBe("最多 500 字");
    expect(
      feedbackProblem({
        type: "case",
        content: "看图",
        images: ["a", "b", "c", "d"],
      })
    ).toBe("最多 3 张截图");
    expect(
      feedbackProblem({ type: "statement", content: "示例写错了", images: [] })
    ).toBe("");
  });

  it("normalizes what the backend sends", () => {
    const item = normalizeFeedback({
      id: 40 as never,
      questionId: 5 as never,
      type: "case",
      content: "用例 3 不对",
      images: ["/img/check/feedback/2026/12/a.png"],
      status: 1,
      reply: "改好了",
      questionPending: 2,
    });
    expect(item).toMatchObject({
      id: "40",
      questionId: "5",
      typeText: "用例",
      status: 1,
      reply: "改好了",
      user: null,
      questionPending: 2,
    });
    expect(item.images).toEqual(["/img/check/feedback/2026/12/a.png"]);
    // 不认识的状态当作待处理
    expect(normalizeFeedback({ status: 9 }).status).toBe(0);
  });
});
