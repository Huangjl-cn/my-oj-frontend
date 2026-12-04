/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 图片上传限额（普通用户）
 */
export type ImageLimits = {
    /**
     * 单张图片最大字节数（GIF 以外），不超过系统上限 10MB
     */
    maxBytes?: number;
    /**
     * 单张 GIF 最大字节数，不超过系统上限 10MB
     */
    gifMaxBytes?: number;
    /**
     * 每人每天最多上传几张；0 = 不让普通用户上传
     */
    dailyCount?: number;
    /**
     * 每人图片空间（字节），只算正在被内容用着的图；0 = 不让普通用户上传
     */
    quotaBytes?: number;
};
