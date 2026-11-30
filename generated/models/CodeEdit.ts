/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { LineDiff } from './LineDiff';

export type CodeEdit = {
    kind?: string;
    oldText?: string;
    newText?: string;
    startLine?: number;
    reason?: string;
    diff?: LineDiff;
};
