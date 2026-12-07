import { normalizeReport, resultText } from "@/services/report";
import { formatSolvedTime, normalizeHome } from "@/services/userHome";

describe("user home", () => {
  it("keeps the record and the comparison", () => {
    const home = normalizeHome({
      banned: false,
      card: { id: 2, userName: "小明", solvedCount: 12, friend: true },
      createTime: "2026-03-01T08:00:00.000+08:00",
      recordPublic: true,
      authoredCount: 3,
      record: {
        total: { all: 10, easy: 4, medium: 4, hard: 2 },
        solved: { all: 5, easy: 3, medium: 2, hard: 0 },
        calendar: { days: [{ date: "2026-12-06", submitCount: 2 }] },
        activeDays: 1,
        streak: 1,
        tags: [{ tag: "动态规划", solved: 3 }],
        languages: [
          { language: "cpp", languageName: "C++ 17", solvedCount: 4 },
        ],
        recentSolved: [
          {
            questionId: 9,
            title: "两数之和",
            tags: ["简单", "数组"],
            solvedTime: "2026-12-06T10:00:00.000+08:00",
            languageName: "C++ 17",
          },
        ],
      },
      bothSolved: 2,
      theirsOnly: 3,
      mineOnly: 0,
    } as never);
    expect(home.card?.userName).toBe("小明");
    expect(home.record?.solved.easy).toBe(3);
    expect(home.record?.languages).toEqual([{ name: "C++ 17", solved: 4 }]);
    expect(home.record?.recentSolved[0]).toMatchObject({
      questionId: "9",
      difficulty: "easy",
    });
    expect(home.compare).toEqual({ both: 2, theirs: 3, mine: 0 });
  });

  it("has no record or comparison when hidden", () => {
    const home = normalizeHome({
      banned: false,
      card: { id: 2 },
      recordPublic: false,
      authoredCount: 1,
    } as never);
    expect(home.recordPublic).toBe(false);
    expect(home.record).toBeNull();
    expect(home.compare).toBeNull();
    expect(normalizeHome({ banned: true } as never).card).toBeNull();
  });

  it("says when a question was solved", () => {
    const now = new Date(2026, 11, 7, 12);
    expect(formatSolvedTime(new Date(2026, 11, 7, 9).toISOString(), now)).toBe(
      "今天"
    );
    expect(formatSolvedTime(new Date(2026, 11, 6, 9).toISOString(), now)).toBe(
      "昨天"
    );
    expect(formatSolvedTime(new Date(2026, 11, 2, 9).toISOString(), now)).toBe(
      "5 天前"
    );
    expect(formatSolvedTime(new Date(2026, 9, 2, 9).toISOString(), now)).toBe(
      "10月2日"
    );
    expect(formatSolvedTime("", now)).toBe("");
  });
});

describe("reports", () => {
  it("keeps what was reported and how it was handled", () => {
    const report = normalizeReport({
      id: 77,
      targetType: "message",
      reason: "ad",
      reasonText: "广告",
      status: 1,
      result: "delete,mute",
      targetUserId: 2,
      target: { id: 2, userName: "坏人" },
      message: { id: 400, senderId: 2, type: "text", content: "加我领资料" },
      context: [
        { id: 399, senderId: 1, type: "text", content: "你好" },
        { id: 400, senderId: 2, type: "text", content: "", recalled: true },
      ],
      targetPending: 2,
      targetReporters: 2,
    } as never);
    expect(report.message?.content).toBe("加我领资料");
    expect(report.context).toHaveLength(2);
    expect(report.result).toEqual(["delete", "mute"]);
    expect(resultText(report.result)).toBe("删了消息、禁止私信");
    expect(normalizeReport({ id: 1, status: 9 } as never).status).toBe(0);
  });
});
