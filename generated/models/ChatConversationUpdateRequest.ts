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
    /**
     * 标为完成（收进「已完成」，同时读完）/ 移回消息列表；来了新消息自动回到列表
     */
    done?: boolean;
};
