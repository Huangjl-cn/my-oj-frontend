/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { SseEmitter } from '../models/SseEmitter';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class RealtimeControllerService {

    /**
     * 推送通道（SSE，GET）；没登录时发一个 denied 就结束
     * @returns SseEmitter OK
     * @throws ApiError
     */
    public static stream(): CancelablePromise<SseEmitter> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/realtime/stream',
        });
    }

}
