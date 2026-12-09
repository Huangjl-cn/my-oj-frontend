/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { ChatUserVO } from './ChatUserVO';

/**
 * 题目反馈
 */
export type QuestionFeedbackVO = {
    id?: number;
    questionId?: number;
    /**
     * 题目名；题目删了为空
     */
    questionTitle?: string;
    /**
     * statement 题面 / case 用例 / starter 初始代码 / solution 题解 / other 其他
     */
    type?: string;
    /**
     * 类型的中文
     */
    typeText?: string;
    content?: string;
    /**
     * 截图地址
     */
    images?: Array<string>;
    /**
     * 反馈时编辑器里的语言
     */
    language?: string;
    /**
     * 0 待处理 / 1 已修复 / 2 不用改
     */
    status?: number;
    /**
     * 管理员的回复
     */
    reply?: string;
    user?: ChatUserVO;
    /**
     * 处理的管理员（管理员看时才有）
     */
    handlerName?: string;
    /**
     * 这道题一共有几条待处理的反馈（管理员看时才有）
     */
    questionPending?: number;
    handleTime?: string;
    createTime?: string;
};
