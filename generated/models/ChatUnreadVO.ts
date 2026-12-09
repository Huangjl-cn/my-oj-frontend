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
    /**
     * 没读的通知条数
     */
    notifications?: number;
    /**
     * 我被禁止私信到什么时候；没禁为空
     */
    mutedUntil?: string;
    /**
     * 我被多人举报、还没处理完：暂时不能给陌生人发消息和加好友
     */
    paused?: boolean;
};
