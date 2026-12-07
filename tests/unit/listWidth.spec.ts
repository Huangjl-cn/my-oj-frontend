import {
  clampWidth,
  readWidth,
  useListWidth,
} from "@/composables/useListWidth";

const LIMITS = { min: 240, max: 420, initial: 320 };

describe("list width", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the width inside the limits", () => {
    expect(clampWidth(100, LIMITS)).toBe(240);
    expect(clampWidth(999, LIMITS)).toBe(420);
    expect(clampWidth(300.4, LIMITS)).toBe(300);
  });

  it("reads a saved width and falls back to the default", () => {
    expect(readWidth("k", LIMITS)).toBe(320);
    localStorage.setItem("k", JSON.stringify({ list: 380 }));
    expect(readWidth("k", LIMITS)).toBe(380);
    localStorage.setItem("k", "{broken");
    expect(readWidth("k", LIMITS)).toBe(320);
  });

  it("drags from where it started, saves on release, double-click resets", () => {
    const { width, handle } = useListWidth("k", LIMITS);
    handle.start();
    handle.move(40);
    handle.move(60);
    expect(width.value).toBe(380);
    handle.end();
    expect(JSON.parse(localStorage.getItem("k") || "{}").list).toBe(380);
    handle.move(500);
    expect(width.value).toBe(420);
    handle.reset();
    expect(width.value).toBe(320);
  });
});
