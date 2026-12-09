import {
  describeNotice,
  mergeNotices,
  normalizeNotice,
  normalizeNoticePage,
  Notice,
  noticeLink,
  noticeMatches,
  noticePreview,
} from "@/services/notification";

vi.mock("../../generated", () => ({
  ChatControllerService: {},
  NotificationControllerService: {},
  QuestionFeedbackControllerService: {},
}));

const notice = (extra: Partial<Notice>): Notice => ({
  id: "10",
  type: "feedback",
  result: "fixed",
  refId: "40",
  questionId: "5",
  subType: "case",
  title: "两数之和",
  content: "",
  read: false,
  createTime: "2026-12-09T10:36:00.000+08:00",
  ...extra,
});

describe("normalizing", () => {
  it("keeps known kinds and fills the rest", () => {
    expect(
      normalizeNotice({
        id: 10 as unknown as number,
        type: "review",
        result: "approved",
      })
    ).toMatchObject({
      id: "10",
      type: "review",
      title: "",
      content: "",
      read: false,
    });
  });

  it("drops kinds added later", () => {
    expect(normalizeNotice({ id: 1, type: "contest" })).toBeNull();
    const page = normalizeNoticePage({
      records: [
        { id: 1, type: "contest" },
        { id: 2, type: "report", result: "handled", read: true },
      ],
      hasMore: true,
      unread: -2,
      done: true,
    });
    expect(page.records.map((item) => item.id)).toEqual(["2"]);
    expect(page.records[0].read).toBe(true);
    expect(page).toMatchObject({ hasMore: true, unread: 0, done: true });
    expect(normalizeNoticePage(null)).toEqual({
      records: [],
      hasMore: false,
      unread: 0,
      done: false,
    });
  });
});

describe("wording", () => {
  it("says what happened to my feedback, with the type and the reply", () => {
    expect(describeNotice(notice({ content: "改好了" }))).toEqual({
      kind: "题目反馈",
      outcome: "已修复",
      tone: "success",
      subject: "你反馈的「两数之和」（用例）",
      note: "改好了",
    });
    expect(
      describeNotice(notice({ result: "declined", subType: "x", title: "" }))
    ).toMatchObject({
      outcome: "不用改",
      tone: "muted",
      subject: "你反馈的题目",
    });
  });

  it("says only whether a report was handled, never how", () => {
    expect(
      describeNotice(
        notice({
          type: "report",
          result: "handled",
          subType: "message",
          title: "小黑",
        })
      )
    ).toMatchObject({
      kind: "举报",
      outcome: "已处理",
      subject: "你举报的「小黑」的消息",
    });
    expect(
      describeNotice(
        notice({
          type: "report",
          result: "rejected",
          subType: "user",
          title: "",
        })
      )
    ).toMatchObject({ outcome: "没有违规", subject: "你举报的对方的资料" });
  });

  it("tells the author how the review went", () => {
    const review = (result: string, content = "") =>
      describeNotice(
        notice({
          type: "review",
          result,
          subType: "",
          title: "接雨水",
          content,
        })
      );
    expect(review("approved")).toMatchObject({
      kind: "题目审核",
      outcome: "已通过",
      tone: "success",
      subject: "你出的「接雨水」",
      note: "",
    });
    expect(review("rejected", "用例太少")).toMatchObject({
      outcome: "没通过",
      tone: "danger",
      note: "用例太少",
    });
    expect(review("removed").outcome).toBe("已下架");
  });

  it("previews the latest one in the list row", () => {
    expect(noticePreview(notice({}))).toBe("题目反馈 · 已修复");
    expect(noticePreview(undefined)).toBe("");
  });
});

describe("links", () => {
  it("opens the question for feedback and reviews, nothing for reports", () => {
    expect(noticeLink(notice({}))).toBe("/problem/5");
    expect(noticeLink(notice({ type: "review", result: "rejected" }))).toBe(
      "/problem/5"
    );
    expect(noticeLink(notice({ type: "report", questionId: "" }))).toBe("");
    expect(noticeLink(notice({ questionId: "" }))).toBe("");
  });
});

describe("search", () => {
  const list = [
    notice({ content: "改好了，谢谢" }),
    notice({ id: "11", type: "report", result: "handled", title: "小黑" }),
  ];

  it("finds 通知 by its name or by what the notices say", () => {
    expect(noticeMatches(list, "通知")).toBe(true);
    expect(noticeMatches(list, "通")).toBe(true);
    expect(noticeMatches(list, "两数")).toBe(true);
    expect(noticeMatches(list, "小黑")).toBe(true);
    expect(noticeMatches(list, "谢谢")).toBe(true);
    expect(noticeMatches(list, "已修复")).toBe(true);
    expect(noticeMatches(list, "接雨水")).toBe(false);
    expect(noticeMatches(list, " ")).toBe(false);
    expect(noticeMatches([], "通知")).toBe(true);
  });
});

describe("merging", () => {
  it("dedupes by id, newest first", () => {
    const merged = mergeNotices(
      [notice({ id: "9" }), notice({ id: "10", read: false })],
      [notice({ id: "10", read: true }), notice({ id: "100" })]
    );
    expect(merged.map((item) => item.id)).toEqual(["100", "10", "9"]);
    expect(merged[1].read).toBe(true);
  });
});
