/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { NotificationVO } from './NotificationVO';

/**
 * 一页通知
 */
export type NotificationListVO = {
    /**
     * 新的在前
     */
    records?: Array<NotificationVO>;
    /**
     * 还有更早的
     */
    hasMore?: boolean;
    /**
     * 没读的条数
     */
    unread?: number;
    /**
     * 「通知」标为完成了（之后没有新通知）：不在消息列表里，在「已完成」里
     */
    done?: boolean;
};
