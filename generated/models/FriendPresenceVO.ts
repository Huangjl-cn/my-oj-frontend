/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 好友的在线状态
 */
export type FriendPresenceVO = {
    /**
     * 好友的用户 id
     */
    userId?: number;
    /**
     * 在线（开着网站）；推送里为空表示看不到了（对方关了在线状态）
     */
    online?: boolean;
    /**
     * 不在线时最近哪天来过：0 今天、1 昨天、N 是 N 天前；超过 30 天或不知道为空
     */
    lastSeenDays?: number;
};
