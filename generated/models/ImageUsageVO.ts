/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 我的图片用量和限额
 */
export type ImageUsageVO = {
    /**
     * 管理员：不限张数和空间（单张仍受 hardMaxBytes 限制）
     */
    unlimited?: boolean;
    /**
     * 正在被内容用着的图片一共多少字节
     */
    usedBytes?: number;
    /**
     * 空间上限（字节）；unlimited 时为 null
     */
    quotaBytes?: number;
    /**
     * 今天传了几张
     */
    todayCount?: number;
    /**
     * 每天最多几张；unlimited 时为 null
     */
    dailyCount?: number;
    /**
     * 单张最大字节数（GIF 以外）
     */
    maxBytes?: number;
    /**
     * 单张 GIF 最大字节数
     */
    gifMaxBytes?: number;
    /**
     * 系统上限：任何人单张都不能超过
     */
    hardMaxBytes?: number;
};
