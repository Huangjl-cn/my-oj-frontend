/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

import type { CodeEditProposal } from './CodeEditProposal';
import type { ContextUsageVO } from './ContextUsageVO';
import type { LevelSuggestionVO } from './LevelSuggestionVO';

export type CompanionHintVO = {
    messageId?: number;
    /**
     * 这条提示按哪一档给的
     */
    hintLevel?: number;
    /**
     * 这一档的名字，如「搭把手」
     */
    stepTitle?: string;
    message?: string;
    /**
     * 这条提示的思考过程，没开思考时为 null
     */
    thinking?: string;
    codeEdits?: CodeEditProposal;
    contextUsage?: ContextUsageVO;
    levelSuggestion?: LevelSuggestionVO;
};
