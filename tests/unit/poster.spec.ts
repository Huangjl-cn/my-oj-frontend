import {
  cardCalendar,
  countDifficulty,
  difficultySegments,
  Poster,
  posterCalendar,
  posterCaption,
  posterFileName,
  posterLink,
  qrMatrix,
  wrapLines,
} from "@/services/poster";

const base = { userName: "小明", date: new Date(2026, 11, 9) };

const submission: Poster = {
  ...base,
  kind: "submission",
  questionId: "2087098032809971713",
  title: "两数之和",
  difficulty: "easy",
  tags: ["数组"],
  language: "Java",
};

/** 每个字符宽 1，方便算 */
const measure = (value: string) => Array.from(value).length;

describe("poster", () => {
  it("points the QR code at the problem, an official list or the site", () => {
    expect(posterLink(submission)).toBe(
      "https://myoj.space/problem/2087098032809971713"
    );
    const list = {
      ...base,
      kind: "list" as const,
      listId: "9",
      title: "热题",
      count: 3,
      difficulty: { easy: 1, medium: 1, hard: 1 },
    };
    expect(posterLink({ ...list, official: true })).toBe(
      "https://myoj.space/lists/9"
    );
    // 自己的题单别人打不开，指向首页
    expect(posterLink({ ...list, official: false })).toBe(
      "https://myoj.space/"
    );
    expect(posterCaption(submission)).toBe("扫码做这道题");
    expect(posterCaption({ ...list, official: true })).toBe("扫码来 MyOJ 刷题");
  });

  it("names the file after the title, without characters files can't have", () => {
    expect(posterFileName(submission)).toBe("MyOJ-两数之和.png");
    expect(posterFileName({ ...submission, title: 'a/b:c*"d"' })).toBe(
      "MyOJ-a b c d.png"
    );
    expect(
      posterFileName({
        ...base,
        kind: "stats",
        solved: 1,
        difficulty: { easy: 1, medium: 0, hard: 0 },
        activeDays: 1,
        streak: 1,
        tags: [],
        days: [],
      })
    ).toBe("MyOJ-战绩-20261209.png");
  });

  it("makes a square QR code", () => {
    const modules = qrMatrix("https://myoj.space/problem/2087098032809971713");
    expect(modules.length).toBeGreaterThanOrEqual(21);
    modules.forEach((row) => expect(row).toHaveLength(modules.length));
    // 左上角的定位图案：第一行前 7 格都是深色
    expect(modules[0].slice(0, 7)).toEqual(Array(7).fill(true));
  });

  it("wraps Chinese by character and keeps English words whole", () => {
    expect(wrapLines("寻找两个正序数组的中位数", 5, measure, 3)).toEqual([
      "寻找两个正",
      "序数组的中",
      "位数",
    ]);
    expect(wrapLines("Two Sum II input", 8, measure, 3)).toEqual([
      "Two Sum",
      "II input",
    ]);
    // 超过行数：最后一行末尾是省略号，而且不超宽
    const cut = wrapLines("寻找两个正序数组的中位数", 5, measure, 2);
    expect(cut).toEqual(["寻找两个正", "序数组的…"]);
    // 一个单词比一行还长：按字断开
    expect(wrapLines("abcdefghij", 4, measure, 5)).toEqual([
      "abcd",
      "efgh",
      "ij",
    ]);
  });

  it("splits the difficulty bar by count and skips empty levels", () => {
    expect(difficultySegments({ easy: 2, medium: 0, hard: 2 })).toEqual([
      { key: "easy", count: 2, from: 0, to: 0.5 },
      { key: "hard", count: 2, from: 0.5, to: 1 },
    ]);
    expect(difficultySegments({ easy: 0, medium: 0, hard: 0 })).toEqual([]);
    expect(
      countDifficulty([["easy", "数组"], ["中等"], ["Hard"], ["数组"]])
    ).toEqual({ easy: 1, medium: 1, hard: 1 });
  });

  it("lays out half a year on the poster", () => {
    const weeks = posterCalendar(
      [{ date: "2026-12-09", submitCount: 3 }],
      new Date(2026, 11, 9)
    );
    expect(weeks).toHaveLength(26);
    // 2026-12-09 是星期三：最后一列第 3 格是今天，后面几天还没到
    const last = weeks[25];
    expect(last[2]).toMatchObject({ date: "2026-12-09", count: 3, level: 2 });
    expect(last[3].future).toBe(true);
  });

  it("turns a stats card's 84 days into 12 weeks ending on the share day", () => {
    const days = Array(84).fill(0);
    days[83] = 1;
    days[82] = 10;
    const weeks = cardCalendar(days, "2026-12-09");
    expect(weeks).toHaveLength(12);
    expect(weeks[11][2]).toMatchObject({ date: "2026-12-09", level: 1 });
    expect(weeks[11][1]).toMatchObject({ date: "2026-12-08", level: 4 });
    expect(weeks[11][3].future).toBe(true);
    expect(weeks[0][0].date).toBe("2026-09-21");
  });
});
