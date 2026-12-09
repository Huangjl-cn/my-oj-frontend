import { ref } from "vue";

import { countPendingFeedback } from "@/services/feedback";

/**
 * 待处理的题目反馈数（只有管理员取）：图标栏「管理」上的数字和题目反馈页共用一份，处理完刷新
 */
const count = ref(0);

export const usePendingFeedback = () => {
  const refresh = async () => {
    try {
      count.value = await countPendingFeedback();
    } catch {
      // 取不到就不显示数字，不打扰
    }
  };
  return { count, refresh };
};
