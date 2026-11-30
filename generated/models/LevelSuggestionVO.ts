/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 建议调到的档位
 */
export type LevelSuggestionVO = {
    /**
     * 档位 1-3（3 是看答案）
     */
    level?: number;
    /**
     * 档位名，如「手把手」
     */
    title?: string;
    /**
     * 要做的事，几个字，如「写解题逻辑」
     */
    reason?: string;
};
