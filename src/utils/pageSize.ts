/**
 * 列表每页条数：选项、按高度自适应、换条数后停在哪一页、记住用户的选择。
 */

/** 后端每页最多给 20 条（防爬），前端的选项不能超过它 */
export const MAX_PAGE_SIZE = 20;

/** 「自适应」在下拉框和偏好里的值 */
export const AUTO_PAGE_SIZE = "auto";

export type PageSizeOption = { value: string; label: string; size: number };

export const pageSizeOption = (size: number): PageSizeOption => ({
  value: String(size),
  label: `${size} 条/页`,
  size,
});

/** 量出来的高度能放下几行：不少于 min，不超过 max（也不超过后端上限） */
export const fitRowCount = (
  available: number,
  rowHeight: number,
  min = 6,
  max = MAX_PAGE_SIZE
) => {
  const upper = Math.min(max, MAX_PAGE_SIZE);
  if (!(available > 0) || !(rowHeight > 0)) return Math.min(min, upper);
  return Math.max(min, Math.min(upper, Math.floor(available / rowHeight)));
};

/** 换每页条数以后翻到哪一页：原来这一页的第一条要还在 */
export const anchorPage = (page: number, oldSize: number, newSize: number) => {
  if (!(oldSize > 0) || !(newSize > 0)) return 1;
  const firstIndex = (Math.max(1, Math.floor(page)) - 1) * oldSize;
  return Math.floor(firstIndex / newSize) + 1;
};

/** 读用户选过的每页条数；没选过、存的值不在选项里、存储不可用时用默认值 */
export const readPageSizePreference = (
  key: string,
  allowed: readonly string[],
  fallback: string
) => {
  try {
    const value = window.localStorage.getItem(key);
    return value != null && allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
};

export const savePageSizePreference = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 存不了就只在这次打开时有效
  }
};
