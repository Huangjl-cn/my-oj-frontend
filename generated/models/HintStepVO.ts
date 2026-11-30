/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 各档位的名字和说明，下标即档位（0-3）
 */
export type HintStepVO = {
    /**
     * 档位 0-3（3 是看答案）
     */
    level?: number;
    /**
     * 名字，如「搭把手」
     */
    title?: string;
    /**
     * 会说到哪，一句话
     */
    description?: string;
    /**
     * 能帮你改代码到哪，一句话
     */
    codeScope?: string;
};
