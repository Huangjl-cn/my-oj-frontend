/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 处理题目反馈
 */
export type QuestionFeedbackHandleRequest = {
    id?: number;
    /**
     * 1 已修复 / 2 不用改
     */
    status?: number;
    /**
     * 回复反馈的人，最多 200 字（可选）
     */
    reply?: string;
    /**
     * 这道题其他待处理的反馈一起结掉（同样的状态和回复）
     */
    includeSameQuestion?: boolean;
};
