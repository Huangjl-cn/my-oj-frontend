import {
  canRecall,
  ChatMessage,
  messagePreview,
  normalizeConversation,
  normalizeMessage,
} from "@/services/chat";
import {
  acceptanceText,
  cardPreview,
  cardRefusal,
  findCardLink,
  normalizeChatCard,
  questionStatusLine,
  statsCardLink,
  weekBars,
} from "@/services/chatCards";
import { Friend } from "@/services/friend";
import { shareCandidates } from "@/services/share";

const ORIGIN = "https://oj.example.com";

describe("chat cards", () => {
  it("normalizes a card and drops unknown types", () => {
    const card = normalizeChatCard({
      type: "submission",
      id: 70 as unknown as number,
      available: true,
      title: "两数之和",
      time: 12,
      beatPercent: 75.5,
      weekDays: [1, 2],
    });
    expect(card?.id).toBe("70");
    expect(card?.time).toBe(12);
    expect(card?.memory).toBeNull();
    expect(card?.beatPercent).toBe(75.5);
    expect(card?.viewerStatus).toBe("");
    expect(normalizeChatCard({ type: "video" })).toBeNull();
    // 推送里的卡片缺类型时用消息上的
    expect(normalizeChatCard({ title: "x" }, "note")?.type).toBe("note");
    // 没写 available 当作能打开
    expect(normalizeChatCard({ type: "list" })?.available).toBe(true);
  });

  it("reads the newer stats fields and keeps old stats cards as they were", () => {
    const card = normalizeChatCard({
      type: "stats",
      authorId: 7 as unknown as number,
      solved: 12,
      solvedByDifficulty: { all: 12, easy: 7, medium: 4, hard: 1 },
      statsDate: "2026-12-09",
      calendarDays: [0, 2, -1],
    });
    expect(card?.solvedByDifficulty).toEqual({ easy: 7, medium: 4, hard: 1 });
    expect(card?.statsDate).toBe("2026-12-09");
    expect(card?.calendarDays).toEqual([0, 2, 0]);

    const old = normalizeChatCard({ type: "stats", solved: 3, weekDays: [1] });
    expect(old?.solvedByDifficulty).toBeNull();
    expect(old?.statsDate).toBe("");
    expect(old?.calendarDays).toEqual([]);
    expect(
      normalizeChatCard({ type: "stats", statsDate: "昨天" })?.statsDate
    ).toBe("");
  });

  it("opens someone's stats on their compare tab and mine on the stats page", () => {
    const card = normalizeChatCard({ type: "stats", authorId: 7 as never });
    expect(card && statsCardLink(card, "1")).toBe("/u/7?tab=compare");
    expect(card && statsCardLink(card, "7")).toBe("/stats");
    // 很早的战绩卡片不知道是谁的
    const unknown = normalizeChatCard({ type: "stats" });
    expect(unknown && statsCardLink(unknown, "1")).toBe("");
  });

  it("turns card messages into cards and previews them", () => {
    const message = normalizeMessage({
      id: 5,
      senderId: 1,
      type: "card",
      cardType: "question",
      content: "看看这题",
      card: { type: "question", title: "两数之和" },
    } as never);
    expect(message.type).toBe("card");
    expect(message.card?.title).toBe("两数之和");
    expect(messagePreview(message, "1")).toBe("[题目] 两数之和 看看这题");
    expect(
      cardPreview(normalizeChatCard({ type: "stats", title: "战绩" }))
    ).toBe("[战绩]");
    // 撤回的卡片不留内容
    const recalled = normalizeMessage({
      id: 6,
      type: "card",
      recalled: true,
      card: { type: "note", title: "秘密" },
    } as never);
    expect(recalled.card).toBeNull();
  });

  it("lets my own cards be recalled like text", () => {
    const sent: ChatMessage = {
      ...normalizeMessage({ id: 5, senderId: 1, type: "card" } as never),
      createTime: new Date(1_000_000).toISOString(),
    };
    expect(canRecall(sent, "1", 1_000_000 + 60_000)).toBe(true);
  });

  it("says where each of us is on a question", () => {
    const card = { viewerStatus: "", senderStatus: "passed" } as const;
    expect(questionStatusLine(card, false, "小明")).toBe(
      "小明已通过 · 你还没做"
    );
    expect(
      questionStatusLine(
        { viewerStatus: "passed", senderStatus: "passed" },
        false,
        "小明"
      )
    ).toBe("小明已通过 · 你也通过了");
    expect(
      questionStatusLine(
        { viewerStatus: "failed", senderStatus: "" },
        true,
        "小明"
      )
    ).toBe("你还没通过");
  });

  it("follows the backend's rules for who gets which card", () => {
    expect(cardRefusal("note", "friend")).toBe("");
    expect(cardRefusal("note", "open")).toBe("笔记和题单只能发给好友");
    expect(cardRefusal("question", "open")).toBe("");
    expect(cardRefusal("question", "request")).toBe("");
    expect(cardRefusal("question", "new")).toBe("第一条消息只能是文字");
    expect(cardRefusal("question", "waiting")).toBe("对方回复前只能发一条");
    expect(cardRefusal("question", "blocked")).toBe("已拉黑对方");
  });

  it("turns a lone link to this site into a card", () => {
    expect(findCardLink(`${ORIGIN}/problem/123`, ORIGIN)).toEqual({
      type: "question",
      id: "123",
      caption: "",
    });
    expect(findCardLink(`看这个 ${ORIGIN}/lists/9 挺好`, ORIGIN)).toEqual({
      type: "list",
      id: "9",
      caption: "看这个 挺好",
    });
    expect(findCardLink(`${ORIGIN}/notes?id=42`, ORIGIN)?.type).toBe("note");
    // 外站、两个链接、别的页面、附言太长：照常发文字
    expect(findCardLink("https://leetcode.cn/problem/1", ORIGIN)).toBeNull();
    expect(
      findCardLink(`${ORIGIN}/problem/1 ${ORIGIN}/problem/2`, ORIGIN)
    ).toBeNull();
    expect(findCardLink(`${ORIGIN}/questions`, ORIGIN)).toBeNull();
    expect(
      findCardLink(`${"字".repeat(201)} ${ORIGIN}/problem/1`, ORIGIN)
    ).toBeNull();
  });

  it("formats the small numbers on cards", () => {
    expect(acceptanceText({ submitNum: 0, acceptedNum: 0 })).toBe("");
    expect(acceptanceText({ submitNum: 8, acceptedNum: 3 })).toBe("38%");
    expect(weekBars([0, 2, 4])).toEqual([0, 0.5, 1, 0, 0, 0, 0]);
    expect(weekBars([])).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe("share candidates", () => {
  const conversation = (peerId: number, state: string, name: string) =>
    normalizeConversation({
      id: peerId * 10,
      state,
      peer: { id: peerId, userName: name },
    } as never);
  const friend = (userId: string, userName: string): Friend => ({
    userId,
    userName,
    userAvatar: "",
    userProfile: "",
    remark: "",
    solvedCount: 0,
  });

  it("puts recent chats first, then other friends, with reasons", () => {
    const people = shareCandidates(
      "note",
      [
        conversation(3, "open", "陌生人甲"),
        conversation(2, "friend", "小明"),
        conversation(4, "gone", "已注销"),
      ],
      [friend("2", "小明"), friend("5", "阿乐")]
    );
    expect(people.map((person) => person.userId)).toEqual(["3", "2", "5"]);
    expect(people[0].refusal).toBe("笔记和题单只能发给好友");
    expect(people[1].refusal).toBe("");
    expect(people[2].friend).toBe(true);
  });

  it("lets strangers already talking get public cards", () => {
    const [person] = shareCandidates(
      "question",
      [conversation(3, "open", "陌生人甲")],
      []
    );
    expect(person.friend).toBe(false);
    expect(person.refusal).toBe("");
  });
});
