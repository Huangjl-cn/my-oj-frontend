/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { ChatCardVO } from './ChatCardVO';
import type { ChatImageVO } from './ChatImageVO';
import type { ChatReactionVO } from './ChatReactionVO';

/**
 * 聊天消息
 */
export type ChatMessageVO = {
    /**
     * 消息 id，按 id 排就是发送顺序
     */
    id?: number;
    /**
     * 会话 id
     */
    conversationId?: number;
    /**
     * 谁发的
     */
    senderId?: number;
    /**
     * text 文字 / system 系统提示 / card 卡片 / sticker OJ 表情（content 是表情的标识）/ image 图片（看 image）
     */
    type?: string;
    /**
     * 正文；卡片消息是附言（可以为空）；图片消息为空；撤回后为空
     */
    content?: string;
    /**
     * 卡片类型（卡片消息才有）：question / solution / submission / note / list / stats
     */
    cardType?: string;
    /**
     * 卡片指向的对象 id
     */
    cardId?: number;
    card?: ChatCardVO;
    image?: ChatImageVO;
    /**
     * 已撤回
     */
    recalled?: boolean;
    /**
     * 管理员因举报删掉的（同时 recalled 为 true）
     */
    removed?: boolean;
    /**
     * 表情回应，先回应的在前；撤回的消息没有
     */
    reactions?: Array<ChatReactionVO>;
    /**
     * 发送时页面生成的 id
     */
    clientId?: string;
    /**
     * 发送时间
     */
    createTime?: string;
};
