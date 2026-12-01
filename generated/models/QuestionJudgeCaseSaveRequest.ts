/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

export type QuestionJudgeCaseSaveRequest = {
    /**
     * 已有用例的 id；新用例不传
     */
    id?: number;
    /**
     * 输入原文，一行一个参数；已有用例不改输入时不传
     */
    input?: string;
    /**
     * 预期输出原文；已有用例不改时不传
     */
    expectedOutput?: string;
    /**
     * 输入来源：manual / upload
     */
    inputSource?: string;
    /**
     * 预期输出来源：manual / upload / standard
     */
    outputSource?: string;
    /**
     * 是否和标程核对一致
     */
    verified?: boolean;
};
