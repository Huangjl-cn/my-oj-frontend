import { readonly, ref } from "vue";

/**
 * 介绍页「潜入题海」：介绍页调 startDive(去哪)，App.vue 里的 DiveTransition 播过场，
 * 海水盖满屏幕时换页，再散开。过场层不在页面里，换页时不会跟着被卸掉。
 */
const target = ref<string | null>(null);

export const useDive = () => ({ target: readonly(target) });

/** 开始潜：已经在潜了就不理 */
export const startDive = (to: string) => {
  if (!target.value) target.value = to;
};

export const endDive = () => {
  target.value = null;
};
