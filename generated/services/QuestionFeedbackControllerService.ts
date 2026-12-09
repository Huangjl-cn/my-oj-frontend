/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseListQuestionFeedbackVO } from '../models/BaseResponseListQuestionFeedbackVO';
import type { BaseResponseLong } from '../models/BaseResponseLong';
import type { BaseResponsePageQuestionFeedbackVO } from '../models/BaseResponsePageQuestionFeedbackVO';
import type { QuestionFeedbackAddRequest } from '../models/QuestionFeedbackAddRequest';
import type { QuestionFeedbackHandleRequest } from '../models/QuestionFeedbackHandleRequest';
import type { QuestionFeedbackQueryRequest } from '../models/QuestionFeedbackQueryRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class QuestionFeedbackControllerService {

    /**
     * 题目反馈列表（管理员）：按状态，待处理的先来的在前
     * @param requestBody 
     * @returns BaseResponsePageQuestionFeedbackVO OK
     * @throws ApiError
     */
    public static listQuestionFeedback(
requestBody: QuestionFeedbackQueryRequest,
): CancelablePromise<BaseResponsePageQuestionFeedbackVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/feedback/admin/list',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 处理题目反馈（管理员）：已修复或不用改，可以回一句
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static handleQuestionFeedback(
requestBody: QuestionFeedbackHandleRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/feedback/admin/handle',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 反馈一道题的问题：类型、说明、最多 3 张截图
     * @param requestBody 
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static addQuestionFeedback(
requestBody: QuestionFeedbackAddRequest,
): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/feedback/add',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 我对这道题的反馈和处理结果，新的在前
     * @param questionId 
     * @returns BaseResponseListQuestionFeedbackVO OK
     * @throws ApiError
     */
    public static listMyQuestionFeedback(
questionId: number,
): CancelablePromise<BaseResponseListQuestionFeedbackVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/feedback/my',
            query: {
                'questionId': questionId,
            },
        });
    }

    /**
     * 待处理的题目反馈数（管理员）
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static countPendingQuestionFeedback(): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/feedback/admin/count',
        });
    }

}
