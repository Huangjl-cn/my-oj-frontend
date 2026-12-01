/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

export type QuestionSubmitCaseVO = {
    /**
     * 判题时是第几个用例（从 1 开始）
     */
    caseIndex?: number;
    /**
     * 现在是第几个用例
     */
    currentIndex?: number;
    /**
     * 提交之后这个用例的内容改过（下载的是现在的版本）
     */
    changed?: boolean;
    /**
     * 输入原文，一行一个参数
     */
    input?: string;
    /**
     * 预期输出原文
     */
    expectedOutput?: string;
};
