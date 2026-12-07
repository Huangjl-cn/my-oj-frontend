/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 举报列表
 */
export type ChatReportQueryRequest = {
    current?: number;
    pageSize?: number;
    sortField?: string;
    sortOrder?: string;
    /**
     * 0 待处理（默认）/ 1 已处理 / 2 驳回
     */
    status?: number;
    /**
     * 只看举报这个人的
     */
    targetUserId?: number;
};
