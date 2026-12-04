import { usePageSize } from "@/composables/usePageSize";
import {
  anchorPage,
  fitRowCount,
  MAX_PAGE_SIZE,
  readPageSizePreference,
} from "@/utils/pageSize";

describe("page size", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("fits as many rows as the height allows, within the limits", () => {
    expect(fitRowCount(58 * 9 + 30, 58)).toBe(9);
    expect(fitRowCount(58 * 15, 58)).toBe(15);
    expect(fitRowCount(100, 58)).toBe(6);
    expect(fitRowCount(58 * 40, 58)).toBe(MAX_PAGE_SIZE);
    expect(fitRowCount(58 * 40, 58, 6, 30)).toBe(MAX_PAGE_SIZE);
    expect(fitRowCount(Number.NaN, 58)).toBe(6);
    expect(fitRowCount(0, 58)).toBe(6);
  });

  it("keeps the first row of the old page on the new page", () => {
    expect(anchorPage(1, 15, 9)).toBe(1);
    expect(anchorPage(3, 9, 12)).toBe(2);
    expect(anchorPage(2, 10, 20)).toBe(1);
    expect(anchorPage(3, 20, 10)).toBe(5);
    expect(anchorPage(0, 10, 20)).toBe(1);
    expect(anchorPage(4, 0, 10)).toBe(1);
  });

  it("reads a saved choice only when it is one of the options", () => {
    expect(readPageSizePreference("k", ["10", "20"], "20")).toBe("20");
    localStorage.setItem("k", "10");
    expect(readPageSizePreference("k", ["10", "20"], "20")).toBe("10");
    localStorage.setItem("k", "500");
    expect(readPageSizePreference("k", ["10", "20"], "20")).toBe("20");
  });

  it("remembers the chosen size and reports the previous one", () => {
    const first = usePageSize("myoj:page-size:test", [10, 20], 20);
    expect(first.pageSize.value).toBe(20);
    expect(first.options.map((option) => option.label)).toEqual([
      "10 条/页",
      "20 条/页",
    ]);
    expect(first.setPageSize("10")).toBe(20);
    expect(first.setPageSize("10")).toBeNull();
    expect(first.setPageSize("15")).toBeNull();
    expect(first.pageSize.value).toBe(10);
    expect(
      usePageSize("myoj:page-size:test", [10, 20], 20).pageSize.value
    ).toBe(10);
  });
});
