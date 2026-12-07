/**
 * 「潜入题海」过场的算法部分（DiveTransition.vue 画）：镜头慢慢沉到水面下——水线（贴着镜头的水面）
 * 从屏幕底下一路往上爬，线下是水下（越往下越暗、有光、有泡泡），爬过屏幕顶就整个到了水下，
 * 再往下沉一点后换页，然后散开。时间都从点下去那一刻算，单位毫秒。
 */
import { RGB } from "@/components/brand/seaScene";

export const DIVE = {
  /** 水线从屏幕底下开始往上爬 */
  waterFrom: 200,
  /** 水线爬过屏幕顶 */
  waterTo: 1400,
  /** 换页：整个到了水下、又沉了一会儿 */
  switchAt: 1500,
  /** 最早什么时候开始散开；换页慢就等换完 */
  revealAt: 1650,
  /** 散开用多久 */
  reveal: 600,
  /** 泡泡开始冒 */
  bubblesFrom: 350,
  /** 泡泡最多的时候每秒冒几个（1920×1000 的屏幕；屏幕大小不同按面积算） */
  peakRate: 360,
  /** 开始散开后再冒多久 */
  tail: 250,
};

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** 两头慢、中间匀，比三次方的缓动中间平稳，看得出水线在一点点往上爬 */
export const easeSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);

export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** 水线的基线离屏幕顶多远：从屏幕下面（height + 30）爬到屏幕上面（-40） */
export const waterLine = (ms: number, height: number) => {
  const p = easeSine(
    clamp01((ms - DIVE.waterFrom) / (DIVE.waterTo - DIVE.waterFrom))
  );
  return height + 30 - p * (height + 70);
};

/** 水线在 x 处的高度：基线上叠两道浪，拍着镜头上下晃 */
export const waterEdge = (x: number, line: number, ms: number, width: number) =>
  line +
  12 * Math.sin((x / width) * 6.5 + ms * 0.004) +
  6 * Math.sin((x / width) * 17 - ms * 0.006);

/** 到了水下又沉了多少（0..1）：水面的亮光往上退，屏幕上沿也暗下去 */
export const sinkAfter = (ms: number) =>
  easeOut(clamp01((ms - DIVE.waterTo + 300) / 700));

/** 每秒冒几个泡泡：越沉越多，水线爬过屏幕顶时最多，开始散开后很快停 */
export const bubbleRate = (
  ms: number,
  revealStart: number,
  area = 1920 * 1000
) => {
  if (ms < DIVE.bubblesFrom) return 0;
  const rise = clamp01(
    (ms - DIVE.bubblesFrom) / (DIVE.waterTo - DIVE.bubblesFrom)
  );
  const fade = 1 - clamp01((ms - revealStart) / DIVE.tail);
  return ((DIVE.peakRate * area) / (1920 * 1000)) * rise * fade;
};

export type Bubble = {
  x: number;
  y: number;
  r: number;
  /** 每秒往上多少像素 */
  speed: number;
  /** 左右晃多远、晃多快、从哪开始晃 */
  sway: number;
  swaySpeed: number;
  phase: number;
  /** 0..1，越大越清楚 */
  alpha: number;
  /** 0..1，刚冒出来时从 0 渐显 */
  shown: number;
};

/** 泡泡渐显用多久 */
const APPEAR_MS = 160;

/**
 * 生一个泡泡：小的多、大的少，大的升得快。
 * 大多数直接冒在水线（top）以下的水里，其余从屏幕下边外面升上来
 */
export const spawnBubble = (
  width: number,
  height: number,
  top: number,
  random: () => number = Math.random
): Bubble => {
  const size = random() ** 2.4;
  const r = 2 + size * 34;
  const from = Math.max(0, top);
  const inside = random() < 0.65 && from < height;
  return {
    x: random() * width,
    y: inside
      ? from + random() * (height - from)
      : height + r + random() * height * 0.12,
    r,
    speed: height * (0.6 + size * 0.8 + random() * 0.35),
    sway: 2 + r * 0.35 + random() * 6,
    swaySpeed: 2 + random() * 3,
    phase: random() * Math.PI * 2,
    alpha: 0.45 + 0.55 * random(),
    shown: 0,
  };
};

/** 往前走 dt 毫秒；返回还在屏幕里的 */
export const stepBubbles = (bubbles: Bubble[], dt: number) => {
  for (const bubble of bubbles) {
    bubble.y -= (bubble.speed * dt) / 1000;
    bubble.shown = Math.min(1, bubble.shown + dt / APPEAR_MS);
  }
  return bubbles.filter((bubble) => bubble.y + bubble.r > -4);
};

/** 泡泡此刻画在哪（左右晃） */
export const bubbleX = (bubble: Bubble, ms: number) =>
  bubble.x +
  bubble.sway * Math.sin((ms / 1000) * bubble.swaySpeed + bubble.phase);

export const mix = (lo: RGB, hi: RGB, t: number): RGB => [
  Math.round(lo[0] + (hi[0] - lo[0]) * t),
  Math.round(lo[1] + (hi[1] - lo[1]) * t),
  Math.round(lo[2] + (hi[2] - lo[2]) * t),
];

export const rgba = ([r, g, b]: RGB, a = 1) => `rgba(${r}, ${g}, ${b}, ${a})`;
