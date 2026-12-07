/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { ChatUserVO } from './ChatUserVO';

/**
 * 好友申请
 */
export type FriendRequestVO = {
    /**
     * 申请 id
     */
    id?: number;
    user?: ChatUserVO;
    /**
     * 申请时间
     */
    createTime?: string;
};
