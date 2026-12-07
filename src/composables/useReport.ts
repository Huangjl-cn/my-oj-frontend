import { ref } from "vue";

import type { ReportTarget } from "@/services/report";

/**
 * 举报对话框：全站一个（App.vue 里），聊天、用户卡片、主页调 openReport 打开
 */
const target = ref<ReportTarget | null>(null);

export const openReport = (value: ReportTarget) => {
  target.value = value;
};

export const closeReport = () => {
  target.value = null;
};

export const useReport = () => ({ target, openReport, closeReport });
