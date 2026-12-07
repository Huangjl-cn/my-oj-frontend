/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseListShareRecipientVO } from '../models/BaseResponseListShareRecipientVO';
import type { BaseResponseListShareResultVO } from '../models/BaseResponseListShareResultVO';
import type { ShareRevokeRequest } from '../models/ShareRevokeRequest';
import type { ShareSendRequest } from '../models/ShareSendRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class ShareControllerService {

    /**
     * 分享给几个人（最多 20 个）：每人的会话里一张卡片，笔记和自己的题单同时开只读；逐个返回结果
     * @param requestBody 
     * @returns BaseResponseListShareResultVO OK
     * @throws ApiError
     */
    public static sendShare(
requestBody: ShareSendRequest,
): CancelablePromise<BaseResponseListShareResultVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/share/send',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 收回笔记、题单的分享：对方不能再看
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static revokeShare(
requestBody: ShareRevokeRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/share/revoke',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 这篇笔记 / 这个题单分享给了谁
     * @param type 
     * @param id 
     * @returns BaseResponseListShareRecipientVO OK
     * @throws ApiError
     */
    public static listShareRecipients(
type: string,
id: number,
): CancelablePromise<BaseResponseListShareRecipientVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/share/list',
            query: {
                'type': type,
                'id': id,
            },
        });
    }

}
