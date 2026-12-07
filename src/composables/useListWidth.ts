import { ref } from "vue";

/**
 * 页面左边列表的宽度：拖它和右边面板之间的竖条（PaneResizer）调整，双击恢复默认，记在本机
 */
export type ListWidthLimits = { min: number; max: number; initial: number };

export const clampWidth = (value: number, limits: ListWidthLimits) =>
  Math.round(Math.min(limits.max, Math.max(limits.min, value)));

export const readWidth = (key: string, limits: ListWidthLimits) => {
  try {
    const saved = Number(JSON.parse(localStorage.getItem(key) || "null")?.list);
    if (Number.isFinite(saved) && saved > 0) return clampWidth(saved, limits);
  } catch {
    // 存的东西坏了就用默认宽度
  }
  return limits.initial;
};

export const useListWidth = (key: string, limits: ListWidthLimits) => {
  const width = ref(readWidth(key, limits));
  let base = width.value;

  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ list: width.value }));
    } catch {
      // 记不住也没关系，这次照样能拖
    }
  };

  const handle = {
    start: () => (base = width.value),
    move: (dx: number) => (width.value = clampWidth(base + dx, limits)),
    end: save,
    nudge: (dx: number) => {
      width.value = clampWidth(width.value + dx, limits);
      save();
    },
    reset: () => {
      width.value = limits.initial;
      save();
    },
  };

  return { width, handle };
};
