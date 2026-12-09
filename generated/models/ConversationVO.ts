/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { ChatMessageVO } from './ChatMessageVO';
import type { ChatUserVO } from './ChatUserVO';

/**
 * 会话
 */
export type ConversationVO = {
    /**
     * 会话 id
     */
    id?: number;
    peer?: ChatUserVO;
    /**
     * 我给对方的备注（是好友时）
     */
    remark?: string;
    /**
     * friend 好友 / open 不是好友但都发过消息 / waiting 我发了一条等对方回 / request 对方先发的，在陌生人消息里 / new 都没发过 / blocked 我拉黑了对方 / gone 对方已注销
     */
    state?: string;
    /**
     * 置顶
     */
    pinned?: boolean;
    /**
     * 免打扰
     */
    muted?: boolean;
    /**
     * 标为完成了（之后没有新消息）：不在消息列表里，在「已完成」里
     */
    done?: boolean;
    /**
     * 未读条数
     */
    unread?: number;
    /**
     * 我读到的最后一条消息 id
     */
    lastReadId?: number;
    lastMessage?: ChatMessageVO;
    /**
     * 最后一条消息的时间；还没有消息时是会话创建时间
     */
    lastMessageTime?: string;
    /**
     * 对方发给我的、待处理的好友申请 id
     */
    requestId?: number;
    /**
     * 我已经申请加对方、对方还没处理
     */
    requestSent?: boolean;
};
