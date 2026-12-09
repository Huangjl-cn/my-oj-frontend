/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 题目反馈列表
 */
export type QuestionFeedbackQueryRequest = {
    current?: number;
    pageSize?: number;
    sortField?: string;
    sortOrder?: string;
    /**
     * 0 待处理（默认）/ 1 已修复 / 2 不用改
     */
    status?: number;
    /**
     * 只看这道题的
     */
    questionId?: number;
};
