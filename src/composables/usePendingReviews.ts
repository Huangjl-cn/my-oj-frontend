import { ref } from "vue";

import { countPendingReview } from "@/services/questionReview";

/**
 * 待审核的题数（只有管理员取）：图标栏「管理」上的数字和题目管理页共用一份，审核完刷新
 */
const count = ref(0);

export const usePendingReviews = () => {
  const refresh = async () => {
    try {
      count.value = await countPendingReview();
    } catch {
      // 取不到就不显示数字，不打扰
    }
  };
  const clear = () => {
    count.value = 0;
  };
  return { count, refresh, clear };
};
