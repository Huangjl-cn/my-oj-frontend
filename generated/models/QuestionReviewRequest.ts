/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

export type QuestionReviewRequest = {
    /**
     * 题目 id
     */
    id?: number;
    /**
     * true 通过 / false 驳回
     */
    approved?: boolean;
    /**
     * 驳回的理由，驳回时必填，最多 200 字
     */
    message?: string;
};
