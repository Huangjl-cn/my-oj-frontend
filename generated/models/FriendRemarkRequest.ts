/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 改好友备注
 */
export type FriendRemarkRequest = {
    /**
     * 好友的用户 id
     */
    userId?: number;
    /**
     * 备注，最多 20 个字；空就去掉
     */
    remark?: string;
};
