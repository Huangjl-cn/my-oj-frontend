/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 按行比较结果里的一行
 */
export type DiffLine = {
    /**
     * keep 没变 / del 删掉的 / add 加上的 / gap 省略了一段没变的行
     */
    type?: string;
    /**
     * 改之前的行号，add 和 gap 没有
     */
    oldLine?: number;
    /**
     * 改之后的行号，del 和 gap 没有
     */
    newLine?: number;
    /**
     * 这一行的内容，gap 没有
     */
    text?: string;
};
