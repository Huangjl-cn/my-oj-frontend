/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 图片概览（管理员）
 */
export type ImageOverviewVO = {
    /**
     * 一共几张（还在存储里的）
     */
    totalCount?: number;
    totalBytes?: number;
    /**
     * 正在被内容用着的
     */
    inUseCount?: number;
    inUseBytes?: number;
    /**
     * 没人用、已过保留期：下次清理会删
     */
    pendingCount?: number;
    pendingBytes?: number;
    /**
     * 没人用、还在保留期里（上传不到 graceDays 天）
     */
    waitingCount?: number;
    waitingBytes?: number;
    /**
     * 没人用的图上传多少天后删
     */
    graceDays?: number;
    /**
     * 每天的定时清理开着没有
     */
    cleanupEnabled?: boolean;
    /**
     * 下次定时清理的时间；没开时为 null
     */
    nextRunTime?: string;
    /**
     * 现在正在清理
     */
    running?: boolean;
};
