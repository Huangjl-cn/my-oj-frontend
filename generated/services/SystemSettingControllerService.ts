/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseImageLimits } from '../models/BaseResponseImageLimits';
import type { ImageLimits } from '../models/ImageLimits';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class SystemSettingControllerService {

    /**
     * @param requestBody 
     * @returns BaseResponseImageLimits OK
     * @throws ApiError
     */
    public static updateImageLimits(
requestBody: ImageLimits,
): CancelablePromise<BaseResponseImageLimits> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/setting/image-limits/update',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @returns BaseResponseImageLimits OK
     * @throws ApiError
     */
    public static getImageLimits(): CancelablePromise<BaseResponseImageLimits> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/setting/image-limits',
        });
    }

}
