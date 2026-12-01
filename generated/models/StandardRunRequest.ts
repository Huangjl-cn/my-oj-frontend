/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { JudgeCaseConfig } from './JudgeCaseConfig';
import type { JudgeConfig } from './JudgeConfig';
import type { StandardRunCase } from './StandardRunCase';

export type StandardRunRequest = {
    /**
     * 已有题目的 id；新建题目不传（用例要全部带内容）
     */
    questionId?: number;
    /**
     * generate 生成预期输出 / verify 和已有的预期输出核对
     */
    mode?: string;
    /**
     * 标程的语言
     */
    language?: string;
    /**
     * 标程代码
     */
    code?: string;
    judgeCase?: JudgeCaseConfig;
    judgeConfig?: JudgeConfig;
    /**
     * 要跑的用例，按顺序
     */
    cases?: Array<StandardRunCase>;
};
