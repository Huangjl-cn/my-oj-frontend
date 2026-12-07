/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { CompareQuestionVO } from './CompareQuestionVO';
import type { OrderItem } from './OrderItem';

export type PageCompareQuestionVO = {
    records?: Array<CompareQuestionVO>;
    total?: number;
    size?: number;
    current?: number;
    orders?: Array<OrderItem>;
    optimizeCountSql?: PageCompareQuestionVO;
    searchCount?: PageCompareQuestionVO;
    optimizeJoinOfCountSql?: boolean;
    maxLimit?: number;
    countId?: string;
    /**
     * @deprecated
     */
    pages?: number;
};
