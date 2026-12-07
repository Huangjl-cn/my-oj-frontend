/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 单独设了图片上传限额的用户
 */
export type UserImageLimitVO = {
    userId?: number;
    userName?: string;
    userAccount?: string;
    userAvatar?: string;
    /**
     * 单张图片最大字节数（GIF 以外）；null 用默认限额
     */
    maxBytes?: number;
    /**
     * 单张 GIF 最大字节数；null 用默认限额
     */
    gifMaxBytes?: number;
    /**
     * 每天最多上传几张；null 用默认限额
     */
    dailyCount?: number;
    /**
     * 图片空间（字节）；null 用默认限额
     */
    quotaBytes?: number;
    /**
     * 正在被内容用着的图片一共多少字节
     */
    usedBytes?: number;
    updateTime?: string;
};
