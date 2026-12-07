/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 未读汇总
 */
export type ChatUnreadVO = {
    /**
     * 好友和已经聊起来的陌生人的未读条数（不含免打扰）
     */
    messages?: number;
    /**
     * 免打扰的会话或陌生人消息里有未读（只亮小圆点）
     */
    quiet?: boolean;
    /**
     * 有未读的陌生人消息个数
     */
    strangers?: number;
    /**
     * 待处理的好友申请个数
     */
    friendRequests?: number;
};
