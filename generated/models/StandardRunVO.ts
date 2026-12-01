/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { StandardRunCaseResult } from './StandardRunCaseResult';

export type StandardRunVO = {
    taskId?: string;
    /**
     * waiting 排队 / running 运行中 / done 跑完 / failed 整体失败（比如编译错误），看 message
     */
    status?: string;
    /**
     * 整体失败的原因
     */
    message?: string;
    total?: number;
    finished?: number;
    /**
     * 跑过的用例里最长的 CPU 时间（毫秒）
     */
    maxTime?: number;
    /**
     * 从请求的 from 开始的结果，按跑完的顺序
     */
    results?: Array<StandardRunCaseResult>;
};
