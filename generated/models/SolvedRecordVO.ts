/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { DifficultyCountVO } from './DifficultyCountVO';
import type { LanguageStatVO } from './LanguageStatVO';
import type { SolvedQuestionVO } from './SolvedQuestionVO';
import type { SubmitCalendarVO } from './SubmitCalendarVO';
import type { TagProgressVO } from './TagProgressVO';

/**
 * 主页上的做题记录
 */
export type SolvedRecordVO = {
    total?: DifficultyCountVO;
    solved?: DifficultyCountVO;
    calendar?: SubmitCalendarVO;
    /**
     * 近一年有提交的天数
     */
    activeDays?: number;
    /**
     * 连续做题天数（今天没做但昨天做了也算还在连续）
     */
    streak?: number;
    /**
     * 通过最多的几个标签（不含难度），solved 是通过数
     */
    tags?: Array<TagProgressVO>;
    /**
     * 通过题数最多的几种语言（只有 solvedCount）
     */
    languages?: Array<LanguageStatVO>;
    /**
     * 最近第一次通过的题（没有 attempts）
     */
    recentSolved?: Array<SolvedQuestionVO>;
};
