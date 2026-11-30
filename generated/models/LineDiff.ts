/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { DiffLine } from './DiffLine';

/**
 * 按行比较的结果：加减行数和逐行改动
 */
export type LineDiff = {
    /**
     * 加上的行数
     */
    added?: number;
    /**
     * 删掉的行数
     */
    removed?: number;
    /**
     * 逐行改动，改动前后各带几行没变的
     */
    lines?: Array<DiffLine>;
    /**
     * 逐行改动太长，只保留了前面一部分
     */
    truncated?: boolean;
};
