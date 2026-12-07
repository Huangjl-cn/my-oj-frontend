/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseChatReportVO } from '../models/BaseResponseChatReportVO';
import type { BaseResponseLong } from '../models/BaseResponseLong';
import type { BaseResponsePageChatReportVO } from '../models/BaseResponsePageChatReportVO';
import type { ChatReportHandleRequest } from '../models/ChatReportHandleRequest';
import type { ChatReportQueryRequest } from '../models/ChatReportQueryRequest';
import type { ChatReportRequest } from '../models/ChatReportRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class ChatReportControllerService {

    /**
     * 举报一条消息（messageId）或一个人的资料（userId）
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static reportChat(
requestBody: ChatReportRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/report',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 举报列表（管理员）：按状态，待处理的先来的在前
     * @param requestBody 
     * @returns BaseResponsePageChatReportVO OK
     * @throws ApiError
     */
    public static listChatReports(
requestBody: ChatReportQueryRequest,
): CancelablePromise<BaseResponsePageChatReportVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/admin/report/list',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 处理举报（管理员）：驳回，或删消息、清空资料，加上禁止私信、封号
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static handleChatReport(
requestBody: ChatReportHandleRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/admin/report/handle',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 一条举报（管理员）：带被举报的消息前后几条和被举报人的近况
     * @param id 
     * @returns BaseResponseChatReportVO OK
     * @throws ApiError
     */
    public static getChatReport(
id: number,
): CancelablePromise<BaseResponseChatReportVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/admin/report/get',
            query: {
                'id': id,
            },
        });
    }

    /**
     * 待处理的举报数（管理员）
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static countPendingChatReports(): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/admin/report/count',
        });
    }

}
