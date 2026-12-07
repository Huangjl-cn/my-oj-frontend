/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 表情回应
 */
export type ChatReactRequest = {
    /**
     * 消息 id
     */
    messageId?: number;
    /**
     * 表情；为空是取消我的回应
     */
    emoji?: string;
};
