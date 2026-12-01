/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

export type QuestionJudgeCaseVO = {
    id?: number;
    /**
     * 输入全文；大用例为 null，看 inputPreview
     */
    input?: string;
    /**
     * 大用例输入的开头一段
     */
    inputPreview?: string;
    /**
     * 输入的字节数
     */
    inputBytes?: number;
    /**
     * 预期输出全文；大用例为 null，看 outputPreview
     */
    expectedOutput?: string;
    /**
     * 大用例预期输出的开头一段
     */
    outputPreview?: string;
    /**
     * 预期输出的字节数
     */
    outputBytes?: number;
    inputSource?: string;
    outputSource?: string;
    verified?: boolean;
};
