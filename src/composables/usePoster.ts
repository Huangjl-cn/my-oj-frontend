import { ref } from "vue";

import type { ListPoster, Poster, StatsPoster } from "@/services/poster";
import store from "@/store";
import { getDifficulty, getTopicTags } from "@/utils/difficulty";

/**
 * 分享海报：全站一个对话框（App.vue 里），做题页、提交详情、题单、学习统计调 openPoster 打开
 */
const poster = ref<Poster | null>(null);

export const openPoster = (value: Poster) => {
  poster.value = value;
};

export const closePoster = () => {
  poster.value = null;
};

export const usePoster = () => ({ poster, openPoster, closePoster });

/** 海报上的人：当前登录的用户 */
const me = () => {
  const user = store.state.user.loginUser;
  return { userName: user?.userName ?? "", userAvatar: user?.userAvatar };
};

export type SubmissionPosterInput = {
  questionId: string;
  title: string;
  /** 题目的标签（含难度） */
  tags?: string[] | null;
  language: string;
  time?: number;
  memory?: number;
  beatPercent?: number | null;
  date?: Date;
};

/** 做出一道题的海报（自己的、通过的提交） */
export const openSubmissionPoster = (input: SubmissionPosterInput) =>
  openPoster({
    kind: "submission",
    ...me(),
    date: input.date ?? new Date(),
    questionId: input.questionId,
    title: input.title,
    difficulty: getDifficulty(input.tags),
    tags: getTopicTags(input.tags),
    language: input.language,
    time: input.time,
    memory: input.memory,
    beatPercent: input.beatPercent,
  });

/** 刷完题单、学习战绩的海报：内容由页面给，人和日期在这里补上 */
export const openOwnPoster = (
  value:
    | Omit<ListPoster, "userName" | "userAvatar" | "date">
    | Omit<StatsPoster, "userName" | "userAvatar" | "date">
) => openPoster({ ...value, ...me(), date: new Date() } as Poster);
