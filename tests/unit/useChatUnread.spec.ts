import { initChat, resetChat, useChat } from "@/composables/useChat";
import {
  fetchConversation,
  fetchConversations,
  fetchUnread,
  normalizeConversation,
} from "@/services/chat";
import type { Mock } from "vitest";

/** 侧栏的未读在本地加减：每来一条消息都去问后端的话，30 人聊天时七成的 SQL 都是它 */

const handlers = new Map<string, (data: unknown) => void>();
vi.mock("@/composables/useRealtime", () => ({
  onRealtime: (name: string, handler: (data: unknown) => void) => {
    handlers.set(name, handler);
    return () => handlers.delete(name);
  },
}));

vi.mock("@/services/chat", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/chat")>()),
  fetchUnread: vi.fn(),
  fetchConversations: vi.fn(),
  fetchConversation: vi.fn(),
  markConversationRead: vi.fn(),
}));

vi.mock("@arco-design/web-vue/es/message", () => ({
  default: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

const ME = "1";
const conversation = (id: string, extra: Record<string, unknown> = {}) =>
  normalizeConversation({
    id: id as unknown as number,
    state: "friend",
    unread: 0,
    lastReadId: "100" as unknown as number,
    ...extra,
  });
const push = (name: string, data: unknown) => handlers.get(name)?.(data);
const message = (conversationId: string, id: string, senderId = "2") => ({
  id,
  conversationId,
  senderId,
  type: "text",
  content: "在吗",
  createTime: "2026-12-11T10:00:00",
});
const settle = async () => {
  await vi.advanceTimersByTimeAsync(300);
};

describe("chat unread counted on the page", () => {
  const chat = useChat();

  beforeEach(async () => {
    vi.useFakeTimers();
    (fetchUnread as Mock).mockReset().mockResolvedValue({
      messages: 3,
      quiet: false,
      strangers: 0,
      friendRequests: 0,
      notifications: 0,
      mutedUntil: "",
      paused: false,
    });
    (fetchConversations as Mock)
      .mockReset()
      .mockResolvedValue([
        conversation("10", { unread: 3 }),
        conversation("11", { muted: true }),
        conversation("12", { state: "request" }),
      ]);
    (fetchConversation as Mock).mockReset();
    resetChat();
    initChat(ME);
    await settle();
  });

  afterEach(() => {
    resetChat();
    vi.useRealTimers();
  });

  it("asks the backend once after logging in", () => {
    expect(fetchUnread).toHaveBeenCalledTimes(1);
    expect(chat.unread.value.messages).toBe(3);
  });

  it("adds a message from a friend without asking the backend", async () => {
    await chat.loadConversations();
    push("message", message("10", "200"));
    await settle();
    expect(chat.unread.value.messages).toBe(4);
    expect(chat.conversationOf("10")?.unread).toBe(4);
    expect(fetchUnread).toHaveBeenCalledTimes(1);
  });

  it("asks the backend for muted chats and strangers, which count differently", async () => {
    await chat.loadConversations();
    push("message", message("11", "201"));
    await settle();
    expect(fetchUnread).toHaveBeenCalledTimes(2);
    push("message", message("12", "202"));
    await settle();
    expect(fetchUnread).toHaveBeenCalledTimes(3);
  });

  it("learns what a chat is when the list was never opened, then counts locally", async () => {
    (fetchConversation as Mock).mockResolvedValue(conversation("10"));
    push("message", message("10", "200"));
    await settle();
    expect(fetchConversation).toHaveBeenCalledTimes(1);
    expect(fetchUnread).toHaveBeenCalledTimes(2);

    (fetchUnread as Mock).mockClear();
    const before = chat.unread.value.messages;
    push("message", message("10", "201"));
    await settle();
    expect(chat.unread.value.messages).toBe(before + 1);
    expect(fetchUnread).not.toHaveBeenCalled();
  });

  it("takes a chat's unread off when it was read in another tab", async () => {
    await chat.loadConversations();
    push("read", { conversationId: "10", lastReadId: "150" });
    await settle();
    expect(chat.unread.value.messages).toBe(0);
    expect(chat.conversationOf("10")?.lastReadId).toBe("150");
    expect(fetchUnread).toHaveBeenCalledTimes(1);

    // 自己标的已读推回来：已经是 0 了，不会减成负的
    push("read", { conversationId: "10", lastReadId: "150" });
    await settle();
    expect(chat.unread.value.messages).toBe(0);
  });

  it("reads the whole chat when I send in it, like the backend does", async () => {
    await chat.loadConversations();
    push("message", message("10", "300", ME));
    await settle();
    expect(chat.conversationOf("10")?.unread).toBe(0);
    expect(chat.conversationOf("10")?.lastReadId).toBe("300");
    expect(chat.unread.value.messages).toBe(0);
    expect(fetchUnread).toHaveBeenCalledTimes(1);
  });

  it("asks again when friendships or chats change", async () => {
    await chat.loadConversations();
    push("friend", { kind: "added" });
    await settle();
    expect(fetchUnread).toHaveBeenCalledTimes(2);
    push("conversation", { conversationId: "10" });
    await settle();
    expect(fetchUnread).toHaveBeenCalledTimes(3);
  });
});
