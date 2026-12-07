import {
  canReact,
  composerLock,
  groupReactions,
  messagePreview,
  normalizeConversation,
  normalizeMessage,
  toggleReaction,
} from "@/services/chat";
import {
  effectOf,
  emojiOnlyCount,
  loadRecentEmoji,
  parseEmojiData,
  rememberEmoji,
  RECENT_LIMIT,
  searchEmoji,
} from "@/services/emoji";
import { EMOJI_DATA } from "@/constants/emojiData";
import { stickerOf, stickerPreview, STICKERS } from "@/services/stickers";

const DATA = `#smileys
😀 嘿嘿 笑脸,脸,高兴
😂 笑哭了 哭,泪,笑
😭 放声大哭 哭,大哭
#people
👍 拇指向上 同意,好,赞`;

describe("emoji data", () => {
  it("parses groups and keywords", () => {
    const catalog = parseEmojiData(DATA);
    expect(catalog.map((group) => group.group)).toEqual(["smileys", "people"]);
    expect(catalog[0].items[1]).toEqual({
      emoji: "😂",
      name: "笑哭了",
      keywords: ["哭", "泪", "笑"],
    });
  });

  it("ships a rich set without flags", () => {
    const catalog = parseEmojiData(EMOJI_DATA);
    const all = catalog.flatMap((group) => group.items);
    expect(all.length).toBeGreaterThan(1300);
    expect(catalog.map((group) => group.group)).not.toContain("flags");
    expect(all.some((item) => item.emoji === "🇨🇳")).toBe(false);
    expect(all.find((item) => item.emoji === "👍")?.name).toBeTruthy();
  });

  it("searches Chinese names first, then keywords", () => {
    const catalog = parseEmojiData(DATA);
    expect(searchEmoji(catalog, "哭").map((item) => item.emoji)).toEqual([
      "😂",
      "😭",
    ]);
    expect(searchEmoji(catalog, "放声大哭")[0].emoji).toBe("😭");
    expect(searchEmoji(catalog, "赞").map((item) => item.emoji)).toEqual([
      "👍",
    ]);
    expect(searchEmoji(catalog, "  ")).toEqual([]);
    expect(searchEmoji(catalog, "猫")).toEqual([]);
  });

  it("remembers recent emoji per person", () => {
    localStorage.clear();
    rememberEmoji("1", "😀");
    rememberEmoji("1", "👍");
    expect(rememberEmoji("1", "😀")).toEqual(["😀", "👍"]);
    expect(loadRecentEmoji("2")).toEqual([]);
    for (let index = 0; index < RECENT_LIMIT + 5; index += 1) {
      rememberEmoji("1", String(index));
    }
    expect(loadRecentEmoji("1")).toHaveLength(RECENT_LIMIT);
  });
});

describe("emoji in messages", () => {
  it("makes up to three emoji big", () => {
    expect(emojiOnlyCount("👍")).toBe(1);
    expect(emojiOnlyCount("👍 🎉")).toBe(2);
    expect(emojiOnlyCount("👨‍👩‍👧❤️😂")).toBe(3);
    expect(emojiOnlyCount("😂😂😂😂")).toBe(0);
    expect(emojiOnlyCount("好的👍")).toBe(0);
    expect(emojiOnlyCount("123")).toBe(0);
    expect(emojiOnlyCount("")).toBe(0);
  });

  it("plays effects only for a lone emoji", () => {
    expect(effectOf("🎉")).toBe("confetti");
    expect(effectOf(" ❤️ ")).toBe("hearts");
    expect(effectOf("🎆")).toBe("fireworks");
    expect(effectOf("🎉🎉")).toBeNull();
    expect(effectOf("恭喜🎉")).toBeNull();
  });
});

describe("reactions", () => {
  it("keeps one per person and toggles my own", () => {
    const mine = { userId: "1", emoji: "👍" };
    const theirs = { userId: "2", emoji: "👍" };
    expect(toggleReaction([theirs], "1", "👍")).toEqual({
      reactions: [theirs, mine],
      emoji: "👍",
    });
    expect(toggleReaction([theirs, mine], "1", "👍")).toEqual({
      reactions: [theirs],
      emoji: null,
    });
    expect(toggleReaction([mine], "1", "❤️").reactions).toEqual([
      { userId: "1", emoji: "❤️" },
    ]);
  });

  it("groups the same emoji", () => {
    const groups = groupReactions(
      [
        { userId: "2", emoji: "👍" },
        { userId: "1", emoji: "😂" },
        { userId: "1", emoji: "👍" },
      ],
      "1"
    );
    expect(
      groups.map((group) => [group.emoji, group.count, group.mine])
    ).toEqual([
      ["👍", 2, true],
      ["😂", 1, true],
    ]);
  });

  it("comes with messages, but not with recalled ones", () => {
    const message = normalizeMessage({
      id: 5,
      senderId: 1,
      type: "text",
      content: "AC 了",
      reactions: [{ userId: 2, emoji: "🎉" }],
    } as never);
    expect(message.reactions).toEqual([{ userId: "2", emoji: "🎉" }]);
    expect(
      normalizeMessage({
        id: 6,
        recalled: true,
        reactions: [{ userId: 2, emoji: "🎉" }],
      } as never).reactions
    ).toEqual([]);
  });

  it("needs a chat that is talking", () => {
    const conversation = (state: string) =>
      normalizeConversation({ id: 1, state } as never);
    expect(canReact(conversation("friend"))).toBe(true);
    expect(canReact(conversation("open"))).toBe(true);
    expect(canReact(conversation("request"))).toBe(false);
    expect(canReact(conversation("waiting"))).toBe(false);
  });
});

describe("stickers and removed messages", () => {
  it("knows the same stickers as the backend", () => {
    expect(STICKERS.map((sticker) => sticker.key)).toEqual([
      "ac",
      "wa",
      "tle",
      "mle",
      "re",
      "ce",
      "ak",
      "orz",
      "mo",
      "oneshot",
      "steady",
      "tight",
      "zero",
      "carry",
      "retry",
      "konjac",
    ]);
    expect(stickerOf("mo")?.text).toBe("%%%");
    expect(stickerOf("nope")).toBeNull();
    expect(stickerPreview("ac")).toBe("[表情] AC");
  });

  it("previews stickers and removed messages", () => {
    const sticker = normalizeMessage({
      id: 7,
      senderId: 2,
      type: "sticker",
      content: "orz",
    } as never);
    expect(sticker.type).toBe("sticker");
    expect(messagePreview(sticker, "1")).toBe("[表情] orz");
    const removed = normalizeMessage({
      id: 8,
      senderId: 2,
      type: "text",
      recalled: true,
      removed: true,
    } as never);
    expect(messagePreview(removed, "1")).toBe("一条消息因违规被删除");
  });
});

describe("restrictions", () => {
  const conversation = (state: string) =>
    normalizeConversation({ id: 1, state } as never);

  it("locks everything while muted", () => {
    const until = new Date(Date.now() + 3_600_000).toISOString();
    expect(
      composerLock(conversation("friend"), { mutedUntil: until, paused: false })
    ).toMatch(/^你被禁止私信到 /);
    const past = new Date(Date.now() - 1000).toISOString();
    expect(
      composerLock(conversation("friend"), { mutedUntil: past, paused: false })
    ).toBe("");
  });

  it("pauses strangers but not friends", () => {
    const paused = { mutedUntil: "", paused: true };
    expect(composerLock(conversation("open"), paused)).toBe(
      "你被多人举报，暂时不能给陌生人发消息"
    );
    expect(composerLock(conversation("friend"), paused)).toBe("");
    expect(composerLock(conversation("open"))).toBe("");
  });
});
