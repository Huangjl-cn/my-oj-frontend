/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 某个人的图片上传限额，为空的项用默认限额
 */
export type UserImageLimitRequest = {
    /**
     * 用户 id
     */
    userId?: number;
    /**
     * 单张图片最大字节数（GIF 以外）
     */
    maxBytes?: number;
    /**
     * 单张 GIF 最大字节数
     */
    gifMaxBytes?: number;
    /**
     * 每天最多上传几张；0 = 不让这个人上传
     */
    dailyCount?: number;
    /**
     * 图片空间（字节）；0 = 不让这个人上传
     */
    quotaBytes?: number;
};
