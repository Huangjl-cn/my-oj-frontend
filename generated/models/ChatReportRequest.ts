/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 举报
 */
export type ChatReportRequest = {
    /**
     * 举报这条消息（只能举报别人发给我的）
     */
    messageId?: number;
    /**
     * 举报这个人的资料：昵称、头像、简介
     */
    userId?: number;
    /**
     * 原因：harass 骚扰 / ad 广告 / improper 不当内容 / other 其他
     */
    reason?: string;
    /**
     * 补充说明，最多 200 字
     */
    detail?: string;
    /**
     * 同时拉黑对方
     */
    block?: boolean;
};
