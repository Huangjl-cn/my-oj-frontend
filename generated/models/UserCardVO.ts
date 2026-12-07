/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 用户卡片
 */
export type UserCardVO = {
    /**
     * 用户 id
     */
    id?: number;
    /**
     * 昵称
     */
    userName?: string;
    /**
     * 头像
     */
    userAvatar?: string;
    /**
     * 简介
     */
    userProfile?: string;
    /**
     * 角色
     */
    userRole?: string;
    /**
     * 通过的题数（题库里的题）
     */
    solvedCount?: number;
    /**
     * 是我自己
     */
    self?: boolean;
    /**
     * 是好友
     */
    friend?: boolean;
    /**
     * 我给他的备注
     */
    remark?: string;
    /**
     * 我拉黑了他
     */
    blocked?: boolean;
    /**
     * 我已经申请加他、他还没处理
     */
    requestSent?: boolean;
    /**
     * 他发给我的、待处理的好友申请 id
     */
    requestId?: number;
};
