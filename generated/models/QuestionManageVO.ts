/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { JudgeCaseConfig } from './JudgeCaseConfig';
import type { JudgeConfig } from './JudgeConfig';
import type { QuestionJudgeCaseVO } from './QuestionJudgeCaseVO';

export type QuestionManageVO = {
    id?: number;
    userId?: number;
    title?: string;
    content?: string;
    tags?: Array<string>;
    answer?: string;
    submitNum?: number;
    acceptedNum?: number;
    /**
     * 审核状态：0 待审核 / 1 已通过 / 2 未通过
     */
    reviewStatus?: number;
    /**
     * 没通过的理由
     */
    reviewMessage?: string;
    judgeConfig?: JudgeConfig;
    judgeCase?: JudgeCaseConfig;
    /**
     * 判题用例，按顺序
     */
    judgeCases?: Array<QuestionJudgeCaseVO>;
    /**
     * 标程的语言
     */
    standardLanguage?: string;
    /**
     * 标程代码
     */
    standardCode?: string;
    createTime?: string;
    updateTime?: string;
};
