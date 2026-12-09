/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 通知
 */
export type NotificationVO = {
    id?: number;
    /**
     * feedback 题目反馈 / report 举报 / review 题目审核
     */
    type?: string;
    /**
     * 反馈 fixed 已修复、declined 不用改；举报 handled 已处理、rejected 没有违规；审核 approved 通过、rejected 没通过、removed 下架
     */
    result?: string;
    /**
     * 反馈、举报、题目的 id
     */
    refId?: number;
    /**
     * 点开去哪道题（反馈、审核）
     */
    questionId?: number;
    /**
     * 反馈的类型（statement、case、starter、solution、other）；举报的是 message 消息还是 user 资料
     */
    subType?: string;
    /**
     * 发通知时的题目名、被举报人的名字（可能为空）
     */
    title?: string;
    /**
     * 管理员的回复、没通过的理由
     */
    content?: string;
    /**
     * 读过了
     */
    read?: boolean;
    createTime?: string;
};
