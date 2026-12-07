/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 处理举报
 */
export type ChatReportHandleRequest = {
    /**
     * 举报 id
     */
    id?: number;
    /**
     * 驳回（为 true 时其他选项不看）
     */
    reject?: boolean;
    /**
     * 删掉被举报的消息（举报消息时）
     */
    deleteMessage?: boolean;
    /**
     * 清空他的昵称、头像、简介（举报资料时）
     */
    clearProfile?: boolean;
    /**
     * 处罚：none 不处罚 / mute 禁止私信几天 / ban 封号
     */
    penalty?: string;
    /**
     * 把举报这个人、还没处理的其他举报一起结掉
     */
    includeOthers?: boolean;
};
