/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 从请求的 from 开始的结果，按跑完的顺序
 */
export type StandardRunCaseResult = {
    key?: string;
    /**
     * 标程在这个用例上正常跑完、输出合法
     */
    ok?: boolean;
    /**
     * 标程的输出（整理成紧凑的 JSON）
     */
    output?: string;
    /**
     * 核对时：和已有的预期输出是否一致；没有预期输出时为 null
     */
    same?: boolean;
    /**
     * 没跑成的原因，比如超时
     */
    message?: string;
};
