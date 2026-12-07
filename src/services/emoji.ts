/**
 * 表情：面板的分类、按需加载的数据、中文搜索、最近使用；消息是不是「纯表情」（放大显示）、
 * 单独发哪几个表情会播动画，表情回应的常用几个。用系统自带的表情字体，不用图片。
 */

export type EmojiGroupKey =
  | "smileys"
  | "people"
  | "nature"
  | "food"
  | "travel"
  | "activities"
  | "objects"
  | "symbols";

export type Emoji = { emoji: string; name: string; keywords: string[] };

export type EmojiCatalog = { group: EmojiGroupKey; items: Emoji[] }[];

export const EMOJI_GROUPS: {
  key: EmojiGroupKey;
  name: string;
  icon: string;
}[] = [
  { key: "smileys", name: "笑脸", icon: "😀" },
  { key: "people", name: "人和手势", icon: "👋" },
  { key: "nature", name: "动物和自然", icon: "🐱" },
  { key: "food", name: "食物", icon: "🍜" },
  { key: "travel", name: "旅行和地点", icon: "🚗" },
  { key: "activities", name: "活动", icon: "⚽" },
  { key: "objects", name: "物品", icon: "💡" },
  { key: "symbols", name: "符号", icon: "💯" },
];

/** 表情回应常用的几个（WhatsApp 那样一排） */
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"];

/** 解析 constants/emojiData.ts 的文本：「#分类」一行，之后每行「表情 中文名 关键词,关键词」 */
export const parseEmojiData = (data: string): EmojiCatalog => {
  const catalog: EmojiCatalog = [];
  let current: EmojiCatalog[number] | null = null;
  for (const line of data.split("\n")) {
    if (!line) continue;
    if (line.startsWith("#")) {
      current = { group: line.slice(1) as EmojiGroupKey, items: [] };
      catalog.push(current);
      continue;
    }
    if (!current) continue;
    const [emoji, name = "", keywords = ""] = line.split(" ");
    current.items.push({
      emoji,
      name,
      keywords: keywords ? keywords.split(",") : [],
    });
  }
  return catalog;
};

let catalogPromise: Promise<EmojiCatalog> | null = null;

/** 第一次打开面板时才加载（单独一个文件，不拖慢首页） */
export const loadEmojiCatalog = () => {
  catalogPromise ??= import("@/constants/emojiData")
    .then((module) => parseEmojiData(module.EMOJI_DATA))
    .catch((error) => {
      catalogPromise = null;
      throw error;
    });
  return catalogPromise;
};

/** 中文名或关键词里有这几个字；名字对上的排前面 */
export const searchEmoji = (
  catalog: EmojiCatalog,
  query: string,
  limit = 120
): Emoji[] => {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { item: Emoji; score: number }[] = [];
  for (const { items } of catalog) {
    for (const item of items) {
      let score = 0;
      for (const word of words) {
        if (item.name === word) score += 4;
        else if (item.name.includes(word)) score += 2;
        else if (item.keywords.some((keyword) => keyword.includes(word)))
          score += 1;
        else {
          score = 0;
          break;
        }
      }
      if (score > 0) scored.push({ item, score });
    }
  }
  // sort 是稳定的：分数一样时保持面板里的顺序
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item }) => item);
};

// ===== 最近使用（localStorage，按人） =====

export const RECENT_LIMIT = 24;

const recentKey = (userId: string) => `myoj:emoji-recent:${userId}`;

export const loadRecentEmoji = (userId: string): string[] => {
  try {
    const list: unknown = JSON.parse(
      localStorage.getItem(recentKey(userId)) ?? "[]"
    );
    return Array.isArray(list)
      ? list.filter((item) => typeof item === "string").slice(0, RECENT_LIMIT)
      : [];
  } catch {
    return [];
  }
};

/** 用过的放到最前面，最多留 RECENT_LIMIT 个；返回新的列表 */
export const rememberEmoji = (userId: string, emoji: string): string[] => {
  const list = [
    emoji,
    ...loadRecentEmoji(userId).filter((item) => item !== emoji),
  ].slice(0, RECENT_LIMIT);
  try {
    localStorage.setItem(recentKey(userId), JSON.stringify(list));
  } catch {
    // 存不了就只是没有「最近使用」
  }
  return list;
};

// ===== 消息里的表情 =====

const PICTURE = /\p{Extended_Pictographic}|⃣/u;
const EMOJI_ONLY =
  /^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️|⃣)+$/u;

/** 按「看到的一个字」切（👨‍👩‍👧 算一个）；老浏览器没有 Segmenter 时按码点切 */
const graphemes = (value: string): string[] =>
  typeof Intl.Segmenter === "function"
    ? Array.from(
        new Intl.Segmenter("zh", { granularity: "grapheme" }).segment(value),
        (part) => part.segment
      )
    : Array.from(value);

/** 消息只有 1 到 3 个表情、没有别的字时返回个数（放大显示，不加气泡），否则 0 */
export const emojiOnlyCount = (text: string): number => {
  const value = text.replace(/\s+/g, "");
  if (!value || value.length > 40) return 0;
  const parts = graphemes(value);
  if (parts.length > 3) return 0;
  return parts.every((part) => EMOJI_ONLY.test(part) && PICTURE.test(part))
    ? parts.length
    : 0;
};

/** 单独发这几个表情会播动画（参考微信 8.0） */
export type EmojiEffect = "confetti" | "hearts" | "fireworks";

const EFFECTS: Record<string, EmojiEffect> = {
  "🎉": "confetti",
  "❤️": "hearts",
  "❤": "hearts",
  "🎆": "fireworks",
};

export const effectOf = (text: string): EmojiEffect | null =>
  EFFECTS[text.trim()] ?? null;
