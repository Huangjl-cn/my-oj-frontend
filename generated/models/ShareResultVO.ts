/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { ChatMessageVO } from './ChatMessageVO';

/**
 * 分享给一个人的结果
 */
export type ShareResultVO = {
    userId?: number;
    success?: boolean;
    /**
     * 发不了的原因
     */
    error?: string;
    message?: ChatMessageVO;
};
