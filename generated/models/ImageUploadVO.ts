/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 上传好的图片
 */
export type ImageUploadVO = {
    /**
     * 站内地址，如 /img/check/note/2026/12/….webp，直接写进 Markdown
     */
    url?: string;
    width?: number;
    height?: number;
    /**
     * 字节数
     */
    size?: number;
};
