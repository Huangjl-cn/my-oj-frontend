/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseNotificationListVO } from '../models/BaseResponseNotificationListVO';
import type { NotificationDoneRequest } from '../models/NotificationDoneRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class NotificationControllerService {

    /**
     * 全部标为已读
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static markNotificationsRead(): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/notification/read',
        });
    }

    /**
     * 「通知」标为完成（从消息列表收起来，同时全部已读），或者移回列表
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static setNotificationsDone(
requestBody: NotificationDoneRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/notification/done',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 我的通知：新的在前，beforeId 往前翻；带未读数和是不是标为完成了
     * @param beforeId 
     * @param limit 
     * @returns BaseResponseNotificationListVO OK
     * @throws ApiError
     */
    public static listNotifications(
beforeId?: number,
limit?: number,
): CancelablePromise<BaseResponseNotificationListVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/notification/list',
            query: {
                'beforeId': beforeId,
                'limit': limit,
            },
        });
    }

}
