/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 和我比的一道题
 */
export type CompareQuestionVO = {
    questionId?: number;
    title?: string;
    /**
     * 标签（含难度）
     */
    tags?: Array<string>;
    submitNum?: number;
    acceptedNum?: number;
    /**
     * 我的状态：passed 已通过 / failed 做过没通过 / judging 判题中 / 空 没做过
     */
    myStatus?: string;
};
