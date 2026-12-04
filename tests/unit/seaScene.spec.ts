import {
  buildLuminanceLut,
  celestialPosition,
  inDuck,
  parseHexColor,
  sceneScale,
} from "@/components/brand/seaScene";

describe("sea scene", () => {
  it("reads token colors and falls back on anything else", () => {
    expect(parseHexColor(" #09090b", [1, 2, 3])).toEqual([9, 9, 11]);
    expect(parseHexColor("#fff", [1, 2, 3])).toEqual([255, 255, 255]);
    expect(parseHexColor("rgb(1, 2, 3)", [7, 8, 9])).toEqual([7, 8, 9]);
    expect(parseHexColor("", [7, 8, 9])).toEqual([7, 8, 9]);
  });

  it("maps brightness 0 and 1 to the two theme colors", () => {
    const lut = buildLuminanceLut([9, 9, 11], [237, 237, 239]);
    const unpack = (v: number) => [v & 255, (v >> 8) & 255, (v >>> 16) & 255];
    expect(lut).toHaveLength(1024);
    expect(unpack(lut[0])).toEqual([9, 9, 11]);
    expect(unpack(lut[1023])).toEqual([237, 237, 239]);
    expect(lut[0] >>> 24).toBe(255);
  });

  it("keeps the moon's glow above the text and inside the window", () => {
    const tall = celestialPosition(960, 540, 260);
    expect(tall.y).toBeCloseTo(540 * 0.22);
    expect(tall.y + 2.1 * tall.r).toBeLessThanOrEqual(260 - 8);

    // 矮窗口：文案很靠上，月亮往上挪，但不出窗口
    const short = celestialPosition(683, 328, 90);
    expect(short.y + 2.1 * short.r).toBeLessThanOrEqual(90 - 8 + 1e-9);
    const squeezed = celestialPosition(683, 328, 20);
    expect(squeezed.y).toBeGreaterThanOrEqual(2.3 * squeezed.r);
  });

  it("draws at most about 1000 points across, never finer than 2px", () => {
    expect(sceneScale(1366)).toBe(2);
    expect(sceneScale(1920)).toBe(2);
    expect(sceneScale(2560)).toBeCloseTo(2.56);
  });

  it("has a duck shape: body, head, bill and tuft, nothing far away", () => {
    expect(inDuck(1, -1)).toBe(true); // 身子
    expect(inDuck(-6.2, -10.4)).toBe(true); // 头
    expect(inDuck(-13, -9.6)).toBe(true); // 扁嘴
    expect(inDuck(-6.8, -15.1)).toBe(true); // 头顶的毛
    expect(inDuck(20, -20)).toBe(false);
    expect(inDuck(-14.5, 0)).toBe(false);
  });
});
