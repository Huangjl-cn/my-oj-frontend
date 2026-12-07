/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 分享
 */
export type ShareSendRequest = {
    /**
     * question 题目 / solution 题解 / submission 提交 / note 笔记 / list 题单 / stats 战绩
     */
    type?: string;
    /**
     * 题目、提交、笔记、题单的 id；题解填题目 id；战绩不填
     */
    id?: number;
    /**
     * 发给谁，最多 20 个
     */
    userIds?: Array<number>;
    /**
     * 附言，可以不填
     */
    message?: string;
};
