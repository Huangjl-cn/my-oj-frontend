import { ref } from "vue";

import { countPendingReports } from "@/services/report";

/**
 * 待处理的举报数（只有管理员取）：图标栏「管理」上的数字和举报处理页共用一份，处理完刷新
 */
const count = ref(0);

export const usePendingReports = () => {
  const refresh = async () => {
    try {
      count.value = await countPendingReports();
    } catch {
      // 取不到就不显示数字，不打扰
    }
  };
  return { count, refresh };
};
