import { computed, ref } from "vue";

import {
  pageSizeOption,
  readPageSizePreference,
  savePageSizePreference,
} from "@/utils/pageSize";

/**
 * 普通列表的每页条数：几个固定选项，用户选过的记在 localStorage（不放进地址栏，是个人的显示偏好）。
 * 题库首页另有「自适应」，在 ProblemsView 里自己算。
 */
export const usePageSize = (
  storageKey: string,
  sizes: readonly number[],
  defaultSize: number
) => {
  const options = sizes.map(pageSizeOption);
  const allowed = options.map((option) => option.value);
  const value = ref(
    readPageSizePreference(storageKey, allowed, String(defaultSize))
  );
  const pageSize = computed(() => Number(value.value));

  /** 换成新的条数；返回换之前的条数，没变时返回 null */
  const setPageSize = (next: string) => {
    if (!allowed.includes(next) || next === value.value) return null;
    const previous = pageSize.value;
    value.value = next;
    savePageSizePreference(storageKey, next);
    return previous;
  };

  return { options, value, pageSize, setPageSize };
};
