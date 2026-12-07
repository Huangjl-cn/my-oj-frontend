/**
 * OJ 表情：sticker 消息的 content 是这里的 key（和后端 ChatStickers 一致）。印章样式，
 * 配色和评测结果一样；图是 StickerImage.vue 按这里的字画的，没有图片文件
 */

export type StickerTone =
  | "green"
  | "red"
  | "amber"
  | "violet"
  | "orange"
  | "gray"
  | "gold"
  | "indigo"
  | "pink"
  | "teal"
  | "blue"
  | "rose";

export type Sticker = {
  key: string;
  /** 印章上的大字，也是会话列表里的名字 */
  text: string;
  /** 下面一行小字 */
  sub: string;
  tone: StickerTone;
  /** rect 方章 / round 圆章 */
  shape: "rect" | "round";
};

export const STICKERS: Sticker[] = [
  { key: "ac", text: "AC", sub: "Accepted", tone: "green", shape: "rect" },
  { key: "wa", text: "WA", sub: "Wrong Answer", tone: "red", shape: "rect" },
  { key: "tle", text: "TLE", sub: "超时了", tone: "amber", shape: "rect" },
  { key: "mle", text: "MLE", sub: "内存爆了", tone: "violet", shape: "rect" },
  { key: "re", text: "RE", sub: "运行出错", tone: "orange", shape: "rect" },
  { key: "ce", text: "CE", sub: "编译不过", tone: "gray", shape: "rect" },
  { key: "ak", text: "AK", sub: "全部通过", tone: "gold", shape: "round" },
  { key: "orz", text: "orz", sub: "跪了", tone: "indigo", shape: "round" },
  { key: "mo", text: "%%%", sub: "膜拜大佬", tone: "pink", shape: "round" },
  { key: "oneshot", text: "一遍过", sub: "1A", tone: "teal", shape: "round" },
  { key: "steady", text: "稳了", sub: "", tone: "blue", shape: "rect" },
  { key: "tight", text: "卡常", sub: "再快一点", tone: "amber", shape: "rect" },
  { key: "zero", text: "爆零", sub: "0 分", tone: "rose", shape: "round" },
  {
    key: "carry",
    text: "求带",
    sub: "大佬带带我",
    tone: "blue",
    shape: "round",
  },
  { key: "retry", text: "再交一发", sub: "", tone: "indigo", shape: "rect" },
  {
    key: "konjac",
    text: "蒟蒻",
    sub: "我太菜了",
    tone: "green",
    shape: "round",
  },
];

const BY_KEY = new Map(STICKERS.map((sticker) => [sticker.key, sticker]));

export const stickerOf = (key: string): Sticker | null =>
  BY_KEY.get(key) ?? null;

/** 会话列表里的摘要 */
export const stickerPreview = (key: string) =>
  `[表情] ${stickerOf(key)?.text ?? ""}`.trim();
