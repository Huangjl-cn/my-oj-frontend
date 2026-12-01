/**
 * 鸭鸭回答里收起了思考过程的消息 id，记在浏览器里：刷新页面、重开面板后仍然是收起的。
 * 只是方便查看的偏好，读写失败（隐私模式、存储被禁）时当作都展开。
 */
const STORAGE_KEY = "myoj:companion-thinking-collapsed";

/** 只记最近收起的这么多条，旧的自然淘汰 */
export const MAX_COLLAPSED_THINKING = 300;

export const loadCollapsedThinking = (): string[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(list)
      ? list.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
};

export const saveCollapsedThinking = (ids: string[]) => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids.slice(-MAX_COLLAPSED_THINKING))
    );
  } catch {
    // 存不下就只在这次打开页面时有效
  }
};
