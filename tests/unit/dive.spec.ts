import {
  bubbleRate,
  bubbleX,
  DIVE,
  mix,
  rgba,
  spawnBubble,
  sinkAfter,
  stepBubbles,
  waterEdge,
  waterLine,
} from "@/components/brand/dive";
import { endDive, startDive, useDive } from "@/composables/useDive";

/** 依次吐出给定的数，用完从头再来 */
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("潜入题海：水线", () => {
  it("从屏幕底下一路爬到屏幕顶，爬完再换页", () => {
    expect(waterLine(0, 900)).toBe(930);
    expect(waterLine(DIVE.waterFrom, 900)).toBe(930);
    expect(waterLine((DIVE.waterFrom + DIVE.waterTo) / 2, 900)).toBeCloseTo(
      445,
      6
    );
    expect(waterLine(DIVE.waterTo, 900)).toBe(-40);
    expect(waterLine(5000, 900)).toBe(-40);
    expect(DIVE.switchAt).toBeGreaterThan(DIVE.waterTo);
  });

  it("一直往上爬，不会往回退", () => {
    let last = Infinity;
    for (let ms = 0; ms <= 2000; ms += 25) {
      const line = waterLine(ms, 900);
      expect(line).toBeLessThanOrEqual(last);
      last = line;
    }
  });

  it("水线是浪：离基线不超过两道浪的高度", () => {
    for (let x = 0; x <= 1600; x += 37) {
      const y = waterEdge(x, 300, 1234, 1600);
      expect(Math.abs(y - 300)).toBeLessThanOrEqual(18);
    }
  });

  it("爬过屏幕顶以后还在往下沉", () => {
    expect(sinkAfter(0)).toBe(0);
    expect(sinkAfter(DIVE.waterTo - 300)).toBe(0);
    expect(sinkAfter(DIVE.switchAt)).toBeGreaterThan(0.5);
    expect(sinkAfter(5000)).toBe(1);
  });
});

describe("潜入题海：泡泡", () => {
  it("点下去先不冒，水线爬过屏幕顶时最多，散开后很快停", () => {
    const reveal = DIVE.revealAt;
    expect(bubbleRate(0, reveal)).toBe(0);
    expect(bubbleRate(DIVE.bubblesFrom, reveal)).toBe(0);
    expect(bubbleRate(DIVE.waterTo, reveal)).toBe(DIVE.peakRate);
    expect(bubbleRate(reveal, reveal)).toBe(DIVE.peakRate);
    expect(bubbleRate(reveal + DIVE.tail / 2, reveal)).toBe(DIVE.peakRate / 2);
    expect(bubbleRate(reveal + DIVE.tail, reveal)).toBe(0);
    // 换页还没完：一直冒
    expect(bubbleRate(4000, Infinity)).toBe(DIVE.peakRate);
    // 屏幕小一半，泡泡也少一半
    expect(bubbleRate(4000, Infinity, 960 * 1000)).toBe(DIVE.peakRate / 2);
  });

  it("小的多、大的少，大的升得快", () => {
    // 依次是：大小、在不在水里、横坐标、纵坐标……
    const small = spawnBubble(1000, 800, 0, sequence(0.1, 0.9, 0.5, 0));
    const big = spawnBubble(1000, 800, 0, sequence(1, 0.9, 0.5, 0));
    expect(small.x).toBe(500);
    expect(small.r).toBeLessThan(3);
    expect(big.r).toBe(36);
    expect(big.speed).toBeGreaterThan(small.speed);
    expect(small.shown).toBe(0);
  });

  it("多数冒在海水里，其余从屏幕下边外面升上来", () => {
    const inWater = spawnBubble(1000, 800, 300, sequence(0.5, 0.1, 0.5, 0.5));
    expect(inWater.y).toBe(550);
    const below = spawnBubble(1000, 800, 300, sequence(0.5, 0.9, 0.5, 0));
    expect(below.y).toBeGreaterThan(800);
    // 海水还在屏幕下面：只能从下面来
    const early = spawnBubble(1000, 800, 900, sequence(0.5, 0.1, 0.5, 0));
    expect(early.y).toBeGreaterThan(800);
  });

  it("往上走、渐显，出了屏幕顶就不要了", () => {
    const bubble = spawnBubble(1000, 800, 0, sequence(0.5));
    const y = bubble.y;
    const kept = stepBubbles([bubble], 100);
    expect(kept).toHaveLength(1);
    expect(kept[0].y).toBeCloseTo(y - bubble.speed / 10, 6);
    expect(kept[0].shown).toBeGreaterThan(0.5);
    stepBubbles(kept, 100);
    expect(kept[0].shown).toBe(1);
    expect(stepBubbles([{ ...bubble, y: -bubble.r - 5 }], 16)).toHaveLength(0);
  });

  it("左右晃不超过晃动幅度", () => {
    const bubble = spawnBubble(1000, 800, 0, sequence(0.3, 0.6, 0.2));
    for (let ms = 0; ms < 3000; ms += 97) {
      expect(Math.abs(bubbleX(bubble, ms) - bubble.x)).toBeLessThanOrEqual(
        bubble.sway + 1e-9
      );
    }
  });
});

describe("潜入题海：颜色和状态", () => {
  it("颜色按比例混", () => {
    expect(mix([0, 0, 0], [200, 100, 50], 0.5)).toEqual([100, 50, 25]);
    expect(rgba([1, 2, 3], 0.5)).toBe("rgba(1, 2, 3, 0.5)");
    expect(rgba([1, 2, 3])).toBe("rgba(1, 2, 3, 1)");
  });

  it("潜的时候再点不算，潜完才能再潜", () => {
    const { target } = useDive();
    startDive("/questions");
    startDive("/lists");
    expect(target.value).toBe("/questions");
    endDive();
    expect(target.value).toBeNull();
    startDive("/lists");
    expect(target.value).toBe("/lists");
    endDive();
  });
});
