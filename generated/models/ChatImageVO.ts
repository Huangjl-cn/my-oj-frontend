/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 聊天里的图片
 */
export type ChatImageVO = {
    /**
     * 地址（/img/check/chat/…）；过期了为空
     */
    url?: string;
    /**
     * 宽（像素），页面先按它留好位置
     */
    width?: number;
    /**
     * 高（像素）
     */
    height?: number;
    /**
     * 过期了（发出超过 30 天），显示「图片已过期」
     */
    expired?: boolean;
};
