import {
  buildTimeline,
  canRecall,
  chatImageBox,
  ChatMessage,
  compareIds,
  composerLock,
  Conversation,
  firstUnreadId,
  formatListTime,
  loadDraft,
  mergeMessages,
  messagePreview,
  normalizeConversation,
  normalizeMessage,
  normalizeUnread,
  parseMessageText,
  saveDraft,
  sortConversations,
  splitConversations,
  unreadBadge,
} from "@/services/chat";
import { withCount } from "@/utils/titleBadge";

vi.mock("../../generated", () => ({ ChatControllerService: {} }));

const ME = "1";
const PEER = "2";

const message = (
  id: string,
  senderId: string,
  minute: number,
  extra: Partial<ChatMessage> = {}
): ChatMessage => ({
  id,
  conversationId: "10",
  senderId,
  type: "text",
  content: `第 ${id} 条`,
  card: null,
  image: null,
  recalled: false,
  removed: false,
  reactions: [],
  clientId: id ? `c-${id}` : `c-pending-${minute}`,
  createTime: new Date(2026, 11, 7, 10, minute).toISOString(),
  ...extra,
});

const conversation = (extra: Partial<Conversation>): Conversation => ({
  ...normalizeConversation({ id: 1 as unknown as number }),
  ...extra,
});

describe("normalizing", () => {
  it("fills defaults and keeps an unknown state out", () => {
    const value = normalizeConversation({
      id: "10" as unknown as number,
      state: "weird",
      unread: -3,
      peer: { id: "2" as unknown as number, userName: "" },
    });
    expect(value.state).toBe("new");
    expect(value.unread).toBe(0);
    expect(value.peer?.userName).toBe("未设置昵称");
    expect(value.lastReadId).toBe("0");
  });

  it("has no peer when the account is gone", () => {
    expect(normalizeConversation({ state: "gone" }).peer).toBeNull();
  });

  it("reads done and the notification count", () => {
    expect(normalizeConversation({ done: true }).done).toBe(true);
    expect(normalizeConversation({}).done).toBe(false);
    expect(normalizeUnread({ notifications: 2 }).notifications).toBe(2);
    expect(normalizeUnread(null).notifications).toBe(0);
  });
});

describe("images", () => {
  const raw = (extra: Record<string, unknown> = {}) =>
    normalizeMessage({
      id: "5" as unknown as number,
      type: "image",
      image: {
        url: "/img/check/chat/2026/12/0123456789abcdef0123456789abcdef.webp",
        width: 1600,
        height: 900,
        expired: false,
      },
      ...extra,
    });

  it("reads the image of an image message", () => {
    const value = raw();
    expect(value.type).toBe("image");
    expect(value.content).toBe("");
    expect(value.image).toEqual({
      url: "/img/check/chat/2026/12/0123456789abcdef0123456789abcdef.webp",
      width: 1600,
      height: 900,
      expired: false,
    });
    expect(messagePreview(value, ME)).toBe("[图片]");
  });

  it("drops the address once expired and the image once recalled", () => {
    expect(
      raw({ image: { url: "/img/x", width: 10, height: 10, expired: true } })
        .image
    ).toEqual({ url: "", width: 10, height: 10, expired: true });
    expect(raw({ recalled: true }).image).toBeNull();
    expect(normalizeMessage({ type: "text", content: "hi" }).image).toBeNull();
  });

  it("fits images into a 260px box without enlarging them", () => {
    expect(chatImageBox(1600, 900)).toEqual({ width: 260, height: 146 });
    expect(chatImageBox(900, 1600)).toEqual({ width: 146, height: 260 });
    expect(chatImageBox(120, 80)).toEqual({ width: 120, height: 80 });
    // 很细长的不会细成一条线
    expect(chatImageBox(2000, 10)).toEqual({ width: 260, height: 48 });
    expect(chatImageBox(0, 0)).toBeNull();
  });
});

describe("ids", () => {
  it("compares snowflake ids as numbers", () => {
    expect(compareIds("9", "10")).toBeLessThan(0);
    expect(compareIds("1234567890123456789", "1234567890123456788")).toBe(1);
    expect(compareIds("5", "5")).toBe(0);
  });
});

describe("badge", () => {
  it("counts messages, friend requests and notifications", () => {
    expect(
      unreadBadge({
        messages: 3,
        quiet: true,
        strangers: 1,
        friendRequests: 2,
        notifications: 1,
        mutedUntil: "",
        paused: false,
      })
    ).toEqual({ count: 6, dot: false });
  });

  it("shows only a dot for muted chats and strangers", () => {
    expect(
      unreadBadge({
        messages: 0,
        quiet: true,
        strangers: 1,
        friendRequests: 0,
        notifications: 0,
        mutedUntil: "",
        paused: false,
      })
    ).toEqual({ count: 0, dot: true });
  });

  it("puts the count in front of the page title", () => {
    expect(withCount("MyOJ", 3)).toBe("(3) MyOJ");
    expect(withCount("(3) MyOJ", 120)).toBe("(99+) MyOJ");
    expect(withCount("(3) 两数之和 · MyOJ", 0)).toBe("两数之和 · MyOJ");
  });
});

describe("done", () => {
  it("keeps done chats, strangers included, only in 已完成, newest first", () => {
    const at = (minute: number) =>
      new Date(2026, 11, 9, 10, minute).toISOString();
    const list = sortConversations([
      conversation({ id: "1", state: "friend", lastMessageTime: at(1) }),
      conversation({ id: "2", state: "request", lastMessageTime: at(2) }),
      conversation({
        id: "3",
        state: "request",
        done: true,
        lastMessageTime: at(3),
      }),
      conversation({
        id: "4",
        state: "friend",
        done: true,
        pinned: true,
        lastMessageTime: at(0),
      }),
      conversation({
        id: "5",
        state: "friend",
        done: true,
        lastMessageTime: at(5),
      }),
    ]);
    const groups = splitConversations(list);
    expect(groups.main.map((item) => item.id)).toEqual(["1"]);
    expect(groups.strangers.map((item) => item.id)).toEqual(["2"]);
    // 已完成里不管置顶，只按时间
    expect(groups.done.map((item) => item.id)).toEqual(["5", "3", "4"]);
  });
});

describe("list", () => {
  it("previews one line, code as [代码], recalls by who", () => {
    expect(
      messagePreview(
        message("5", PEER, 0, {
          content: "看这段\n```java\nint a;\n```\n对吗",
        }),
        ME
      )
    ).toBe("看这段 [代码] 对吗");
    expect(messagePreview(message("5", ME, 0, { recalled: true }), ME)).toBe(
      "你撤回了一条消息"
    );
    expect(messagePreview(message("5", PEER, 0, { recalled: true }), ME)).toBe(
      "对方撤回了一条消息"
    );
  });

  it("sorts pinned first, then newest", () => {
    const list = sortConversations([
      conversation({ id: "1", lastMessageTime: "2026-12-07T01:00:00Z" }),
      conversation({ id: "2", lastMessageTime: "2026-12-07T03:00:00Z" }),
      conversation({
        id: "3",
        pinned: true,
        lastMessageTime: "2026-12-01T00:00:00Z",
      }),
    ]);
    expect(list.map((item) => item.id)).toEqual(["3", "2", "1"]);
  });

  it("formats list times like chat apps", () => {
    const now = new Date(2026, 11, 7, 15, 0);
    expect(formatListTime(new Date(2026, 11, 7, 9, 5).toISOString(), now)).toBe(
      "09:05"
    );
    expect(
      formatListTime(new Date(2026, 11, 6, 23, 0).toISOString(), now)
    ).toBe("昨天");
    expect(formatListTime(new Date(2026, 10, 3).toISOString(), now)).toBe(
      "11月3日"
    );
    expect(formatListTime(new Date(2025, 10, 3).toISOString(), now)).toBe(
      "2025年11月3日"
    );
  });

  it("locks the composer while waiting for a reply", () => {
    expect(composerLock(conversation({ state: "waiting" }))).toBe(
      "对方回复前只能发一条"
    );
    expect(composerLock(conversation({ state: "request" }))).toBe("");
    expect(composerLock(conversation({ state: "blocked" }))).toBe("已拉黑对方");
  });
});

describe("timeline", () => {
  const now = new Date(2026, 11, 7, 12, 0);

  it("adds a time row first and after a 5-minute gap, and groups runs", () => {
    const rows = buildTimeline(
      [
        message("1", PEER, 0),
        message("2", PEER, 1),
        message("3", ME, 2),
        message("4", ME, 10),
      ],
      ME,
      "",
      now
    );
    expect(rows.map((row) => row.kind)).toEqual([
      "time",
      "message",
      "message",
      "message",
      "time",
      "message",
    ]);
    const messages = rows.filter((row) => row.kind === "message");
    expect(
      messages.map((row) => (row.kind === "message" ? row.grouped : null))
    ).toEqual([false, true, false, false]);
    expect(rows[0]).toMatchObject({ kind: "time", label: "10:00" });
  });

  it("puts the unread line before the first unread and breaks the run there", () => {
    const rows = buildTimeline(
      [message("1", PEER, 0), message("2", PEER, 1)],
      ME,
      "2",
      now
    );
    expect(rows.map((row) => row.kind)).toEqual([
      "time",
      "message",
      "unread",
      "message",
    ]);
    expect(rows[3]).toMatchObject({ grouped: false });
  });

  it("finds the first unread message from the other person", () => {
    const list = [
      message("1", PEER, 0),
      message("2", ME, 1),
      message("3", PEER, 2),
    ];
    expect(firstUnreadId(list, "1", ME)).toBe("3");
    expect(firstUnreadId(list, "3", ME)).toBe("");
  });
});

describe("merging messages", () => {
  it("dedupes and swaps a pending message for the saved one", () => {
    const pending = message("", ME, 5, {
      clientId: "c-x",
      status: "sending",
    });
    const saved = message("7", ME, 5, { clientId: "c-x" });
    const merged = mergeMessages(
      [message("5", PEER, 0), pending],
      [saved, message("5", PEER, 0)]
    );
    expect(merged.map((item) => item.id)).toEqual(["5", "7"]);
    expect(merged[1].status).toBeUndefined();
  });

  it("keeps pending messages after the sent ones", () => {
    const merged = mergeMessages(
      [message("", ME, 9, { clientId: "c-a", status: "failed" })],
      [message("8", PEER, 1), message("3", PEER, 0)]
    );
    expect(merged.map((item) => item.id || item.clientId)).toEqual([
      "3",
      "8",
      "c-a",
    ]);
  });

  it("does not let a stale pending copy override the saved message", () => {
    const merged = mergeMessages(
      [message("7", ME, 5, { clientId: "c-x" })],
      [message("", ME, 5, { clientId: "c-x", status: "sending" })]
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe("7");
  });
});

describe("recall", () => {
  it("is for my own sent text within two minutes", () => {
    const sent = message("7", ME, 0);
    const at = Date.parse(sent.createTime);
    expect(canRecall(sent, ME, at + 60_000)).toBe(true);
    expect(canRecall(sent, ME, at + 3 * 60_000)).toBe(false);
    expect(canRecall(message("8", PEER, 0), ME, at)).toBe(false);
    expect(canRecall(message("", ME, 0, { status: "sending" }), ME, at)).toBe(
      false
    );
  });
});

describe("message text", () => {
  it("splits code blocks and links", () => {
    expect(
      parseMessageText(
        "看 https://example.com/a 这段\n```java\nint a = 1;\n```\n对吗"
      )
    ).toEqual([
      { kind: "text", text: "看 " },
      { kind: "link", text: "https://example.com/a" },
      { kind: "text", text: " 这段" },
      { kind: "code", language: "java", code: "int a = 1;" },
      { kind: "text", text: "对吗" },
    ]);
  });

  it("takes an unclosed fence to the end", () => {
    expect(parseMessageText("```\nfor (;;)")).toEqual([
      { kind: "code", language: "", code: "for (;;)" },
    ]);
  });
});

describe("drafts", () => {
  it("saves, loads and clears per person and conversation", () => {
    saveDraft("1", "10", "还没写完");
    expect(loadDraft("1", "10")).toBe("还没写完");
    expect(loadDraft("2", "10")).toBe("");
    saveDraft("1", "10", "  ");
    expect(loadDraft("1", "10")).toBe("");
  });
});
