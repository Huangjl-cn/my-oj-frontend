/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 发消息
 */
export type ChatSendRequest = {
    /**
     * 会话 id
     */
    conversationId?: number;
    /**
     * 正文，最多 2000 字
     */
    content?: string;
    /**
     * OJ 表情的标识（ChatStickers）；有值时发表情，content 不用填
     */
    sticker?: string;
    /**
     * 图片地址（自己用 purpose=chat 传的）；有值时发图片，content 不用填
     */
    image?: string;
    /**
     * 页面生成的 id（最长 64）：发送重试时不重复保存
     */
    clientId?: string;
};
