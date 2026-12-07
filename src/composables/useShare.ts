import { ref } from "vue";

import type { CardType } from "@/services/chatCards";

/**
 * 「发给好友」对话框：全站一个（App.vue 里），各页面调 openShare 打开
 */
export type ShareSubject = {
  type: CardType;
  /** 战绩为空 */
  id: string | null;
  /** 对话框上显示的名字 */
  title: string;
};

const subject = ref<ShareSubject | null>(null);
/** 每发出去一次加一：笔记、题单页面的「分享给了谁」跟着刷新 */
const sentCount = ref(0);

export const openShare = (value: ShareSubject) => {
  subject.value = value;
};

export const closeShare = () => {
  subject.value = null;
};

export const markShared = () => {
  sentCount.value += 1;
};

export const useShare = () => ({
  subject,
  sentCount,
  openShare,
  closeShare,
  markShared,
});
