/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 会话设置
 */
export type ChatConversationUpdateRequest = {
    /**
     * 会话 id
     */
    conversationId?: number;
    /**
     * 置顶
     */
    pinned?: boolean;
    /**
     * 免打扰
     */
    muted?: boolean;
};
