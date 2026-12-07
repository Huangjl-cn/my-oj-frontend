/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { ChatMessageVO } from './ChatMessageVO';
import type { ChatUserVO } from './ChatUserVO';

/**
 * 举报
 */
export type ChatReportVO = {
    id?: number;
    /**
     * message 消息 / user 资料
     */
    targetType?: string;
    /**
     * 原因：harass / ad / improper / other
     */
    reason?: string;
    /**
     * 原因的中文
     */
    reasonText?: string;
    /**
     * 补充说明
     */
    detail?: string;
    /**
     * 0 待处理 / 1 已处理 / 2 驳回
     */
    status?: number;
    /**
     * 怎么处理的：delete、clear、mute、ban 逗号分隔；驳回 reject；和别的一起结掉的 together
     */
    result?: string;
    reporter?: ChatUserVO;
    target?: ChatUserVO;
    /**
     * 被举报的人的 id
     */
    targetUserId?: number;
    message?: ChatMessageVO;
    profile?: ChatUserVO;
    /**
     * 举报这个人、还没处理的有几条
     */
    targetPending?: number;
    /**
     * 其中是几个不同的人举报的
     */
    targetReporters?: number;
    /**
     * 处理的管理员
     */
    handlerName?: string;
    handleTime?: string;
    createTime?: string;
    /**
     * 被举报的消息和前后各几条（举报消息时，单独取一条才有）；撤回的没有正文
     */
    context?: Array<ChatMessageVO>;
    /**
     * 被举报的人一共被举报过几次（单独取一条才有）
     */
    targetTotal?: number;
    /**
     * 被举报的人现在禁止私信到什么时候（单独取一条才有）
     */
    targetMutedUntil?: string;
};
