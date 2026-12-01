/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 要跑的用例，按顺序
 */
export type StandardRunCase = {
    /**
     * 页面上的用例标识，结果按它对应回去
     */
    key?: string;
    /**
     * 已保存用例的 id
     */
    id?: number;
    /**
     * 输入原文；不传就用已保存的
     */
    input?: string;
    /**
     * 预期输出原文（核对时用）；不传就用已保存的
     */
    expectedOutput?: string;
};
