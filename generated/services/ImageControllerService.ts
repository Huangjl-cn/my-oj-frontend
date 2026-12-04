/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseImageOverviewVO } from '../models/BaseResponseImageOverviewVO';
import type { BaseResponseImageUploadVO } from '../models/BaseResponseImageUploadVO';
import type { BaseResponseImageUsageVO } from '../models/BaseResponseImageUsageVO';
import type { BaseResponseListImageCleanupRunVO } from '../models/BaseResponseListImageCleanupRunVO';
import type { ImageDeleteRequest } from '../models/ImageDeleteRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class ImageControllerService {

    /**
     * @param purpose 
     * @param formData 
     * @returns BaseResponseImageUploadVO OK
     * @throws ApiError
     */
    public static upload(
purpose: string,
formData?: {
file: Blob;
},
): CancelablePromise<BaseResponseImageUploadVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/image/upload',
            query: {
                'purpose': purpose,
            },
            formData: formData,
            mediaType: 'multipart/form-data',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static deleteByAdmin(
requestBody: ImageDeleteRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/image/admin/delete',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static runCleanup(): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/image/admin/cleanup/run',
        });
    }

    /**
     * @returns BaseResponseImageUsageVO OK
     * @throws ApiError
     */
    public static getUsage(): CancelablePromise<BaseResponseImageUsageVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/image/usage',
        });
    }

    /**
     * @returns BaseResponseImageOverviewVO OK
     * @throws ApiError
     */
    public static getOverview(): CancelablePromise<BaseResponseImageOverviewVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/image/admin/overview',
        });
    }

    /**
     * @returns BaseResponseListImageCleanupRunVO OK
     * @throws ApiError
     */
    public static listCleanupRuns(): CancelablePromise<BaseResponseListImageCleanupRunVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/image/admin/cleanup/list',
        });
    }

}
