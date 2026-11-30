/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

export type QuestionQueryRequest = {
    current?: number;
    pageSize?: number;
    sortField?: string;
    sortOrder?: string;
    id?: number;
    userId?: number;
    title?: string;
    content?: string;
    tags?: Array<string>;
    difficulty?: string;
    unsolvedOnly?: boolean;
    reviewStatus?: number;
    answer?: string;
};
