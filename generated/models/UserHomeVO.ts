/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { SolvedRecordVO } from './SolvedRecordVO';
import type { UserCardVO } from './UserCardVO';

/**
 * 个人主页
 */
export type UserHomeVO = {
    /**
     * 账号被封了：只有这一项和 card.id
     */
    banned?: boolean;
    card?: UserCardVO;
    /**
     * 加入时间
     */
    createTime?: string;
    /**
     * 他公开了做题记录（个人中心的开关）
     */
    recordPublic?: boolean;
    /**
     * 他出的、审核通过的题数
     */
    authoredCount?: number;
    record?: SolvedRecordVO;
    /**
     * 我们都通过了的题数（看别人、他公开了记录时才有）
     */
    bothSolved?: number;
    /**
     * 他通过了、我还没通过的题数
     */
    theirsOnly?: number;
    /**
     * 我通过了、他还没通过的题数
     */
    mineOnly?: number;
};
