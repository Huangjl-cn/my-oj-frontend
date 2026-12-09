/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 题目反馈
 */
export type QuestionFeedbackAddRequest = {
    questionId?: number;
    /**
     * statement 题面 / case 用例 / starter 初始代码 / solution 题解 / other 其他
     */
    type?: string;
    /**
     * 哪里有问题，最多 500 字
     */
    content?: string;
    /**
     * 截图地址，最多 3 张，要是自己传的反馈截图（purpose=feedback）
     */
    images?: Array<string>;
    /**
     * 编辑器里正在用的语言（可选）
     */
    language?: string;
};
