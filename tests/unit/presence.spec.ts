import {
  normalizePresence,
  presenceText,
  readPresenceEvent,
} from "@/services/presence";

const generated = vi.hoisted(() => ({ listFriendPresence: vi.fn() }));
const realtime = vi.hoisted(() => ({
  handlers: new Map<string, (data: unknown) => void>(),
  status: { value: "idle" },
}));

vi.mock("../../generated", () => ({
  FriendControllerService: generated,
}));

vi.mock("@/composables/useRealtime", () => ({
  onRealtime: (name: string, handler: (data: unknown) => void) => {
    realtime.handlers.set(name, handler);
    return () => realtime.handlers.delete(name);
  },
  realtimeStatus: realtime.status,
}));

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const answer = (data: unknown[]) =>
  generated.listFriendPresence.mockResolvedValueOnce({ code: 0, data });

describe("在线状态：整理和文字", () => {
  it("在线、哪天来过；看不到的、不知道的不要", () => {
    expect(normalizePresence({ userId: "2", online: true })).toEqual({
      online: true,
      lastSeenDays: null,
    });
    expect(
      normalizePresence({ userId: "2", online: false, lastSeenDays: 3 })
    ).toEqual({ online: false, lastSeenDays: 3 });
    expect(normalizePresence({ userId: "2", online: null })).toBeNull();
    expect(normalizePresence({ userId: "2", online: false })).toBeNull();
    expect(
      normalizePresence({ userId: "2", online: false, lastSeenDays: -1 })
    ).toBeNull();
  });

  it("文字只说到哪天", () => {
    expect(presenceText({ online: true, lastSeenDays: null })).toBe("在线");
    expect(presenceText({ online: false, lastSeenDays: 0 })).toBe("今天来过");
    expect(presenceText({ online: false, lastSeenDays: 1 })).toBe("昨天来过");
    expect(presenceText({ online: false, lastSeenDays: 12 })).toBe(
      "12 天前来过"
    );
    expect(presenceText(null)).toBe("");
  });

  it("推送：别人的改一个人，我自己的整个重新拉", () => {
    expect(readPresenceEvent({ userId: "2", online: true }, "1")).toEqual({
      kind: "set",
      userId: "2",
      presence: { online: true, lastSeenDays: null },
    });
    expect(readPresenceEvent({ userId: "2", online: null }, "1")).toEqual({
      kind: "set",
      userId: "2",
      presence: null,
    });
    expect(readPresenceEvent({ userId: "1" }, "1")).toEqual({
      kind: "reload",
    });
    expect(readPresenceEvent("ok", "1")).toBeNull();
  });
});

describe("在线状态：整个页面一份", () => {
  beforeEach(() => {
    vi.resetModules();
    generated.listFriendPresence.mockReset();
    realtime.handlers.clear();
    realtime.status.value = "idle";
  });

  const setUp = async () => {
    const module = await import("@/composables/usePresence");
    module.initPresence("1");
    return { ...module, presence: module.usePresence() };
  };

  it("连上推送时拉一次，之后按推送改", async () => {
    const { presence } = await setUp();
    expect(generated.listFriendPresence).not.toHaveBeenCalled();

    answer([
      { userId: "2", online: true },
      { userId: "3", online: false, lastSeenDays: 2 },
    ]);
    realtime.handlers.get("ready")?.(undefined);
    await flush();
    expect(presence.textOf("2")).toBe("在线");
    expect(presence.textOf("3")).toBe("2 天前来过");
    expect(presence.textOf("4")).toBe("");

    realtime.handlers.get("presence")?.({
      userId: "2",
      online: false,
      lastSeenDays: 0,
    });
    expect(presence.isOnline("2")).toBe(false);
    expect(presence.textOf("2")).toBe("今天来过");

    realtime.handlers.get("presence")?.({ userId: "3", online: null });
    expect(presence.textOf("3")).toBe("");
  });

  it("我在别的标签页改了开关、好友关系变了：重新拉", async () => {
    await setUp();
    answer([]);
    realtime.handlers.get("presence")?.({ userId: "1" });
    answer([]);
    realtime.handlers.get("friend")?.({ kind: "added" });
    await flush();
    expect(generated.listFriendPresence).toHaveBeenCalledTimes(2);
  });

  it("退出登录就清空，晚到的结果也不要", async () => {
    const { presence, resetPresence } = await setUp();
    let resolve: (value: unknown) => void = () => undefined;
    generated.listFriendPresence.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      })
    );
    realtime.handlers.get("ready")?.(undefined);
    resetPresence();
    resolve({ code: 0, data: [{ userId: "2", online: true }] });
    await flush();
    expect(presence.isOnline("2")).toBe(false);

    realtime.handlers.get("presence")?.({ userId: "2", online: true });
    expect(presence.isOnline("2")).toBe(false);
  });

  it("拉不到就什么都不显示", async () => {
    const { presence } = await setUp();
    generated.listFriendPresence.mockRejectedValueOnce(new Error("网络"));
    realtime.handlers.get("ready")?.(undefined);
    await flush();
    expect(presence.textOf("2")).toBe("");
  });
});
