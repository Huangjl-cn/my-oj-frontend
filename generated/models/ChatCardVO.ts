/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { DifficultyCountVO } from './DifficultyCountVO';

/**
 * 聊天卡片
 */
export type ChatCardVO = {
    /**
     * question 题目 / solution 题解 / submission 提交 / note 笔记 / list 题单 / stats 战绩
     */
    type?: string;
    /**
     * 指向的对象：题目、提交、笔记、题单的 id；题解是题目 id；战绩为空
     */
    id?: number;
    /**
     * 还能不能打开；false 时显示「已失效」（删了、收回了、不再是好友）
     */
    available?: boolean;
    /**
     * 标题：题目名、笔记标题、题单名；失效时是分享时的标题
     */
    title?: string;
    /**
     * 题目的标签（含难度标签）
     */
    tags?: Array<string>;
    submitNum?: number;
    acceptedNum?: number;
    /**
     * 看卡片的人在这道题上的状态：passed / failed / judging；没做过为空
     */
    viewerStatus?: string;
    /**
     * 发卡片的人在这道题上的状态，取值同上
     */
    senderStatus?: string;
    /**
     * 所属题目（提交、笔记）
     */
    questionId?: number;
    questionTitle?: string;
    /**
     * 判题结果（分享时的）：accepted / wrong_answer / time_limit / memory_limit / runtime_error / compile_error / other
     */
    judgeResult?: string;
    /**
     * 判题结果的说法，例如「通过」「答案错误」
     */
    judgeText?: string;
    language?: string;
    /**
     * 耗时（ms）
     */
    time?: number;
    /**
     * 内存（KB）
     */
    memory?: number;
    /**
     * 耗时超过了同题同语言通过提交的百分之多少（0～100），只有通过的提交才有
     */
    beatPercent?: number;
    /**
     * 作者：提交的人，笔记、题单、战绩的主人
     */
    authorId?: number;
    authorName?: string;
    /**
     * 笔记开头的纯文字摘要（能打开时才有）
     */
    excerpt?: string;
    /**
     * 笔记最后修改时间
     */
    updateTime?: string;
    /**
     * 题单类型：favorite / custom / official
     */
    listType?: string;
    questionCount?: number;
    /**
     * 其中看卡片的人通过了几道
     */
    solvedCount?: number;
    /**
     * 一共通过了几道题
     */
    solved?: number;
    /**
     * 连续做题天数
     */
    streak?: number;
    /**
     * 最近 7 天第一次通过的题数
     */
    weekSolved?: number;
    /**
     * 最近 7 天的提交次数
     */
    weekSubmits?: number;
    /**
     * 最近 7 天每天的提交次数，从 6 天前到今天
     */
    weekDays?: Array<number>;
    solvedByDifficulty?: DifficultyCountVO;
    /**
     * 分享的那天 yyyy-MM-dd（2026-12 之后分享的才有）
     */
    statsDate?: string;
    /**
     * 最近 84 天（12 周）每天的提交次数，从 83 天前到分享那天（2026-12 之后分享的才有）
     */
    calendarDays?: Array<number>;
};
