/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AdminPasswordResetRequest } from '../models/AdminPasswordResetRequest';
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseLoginUserVO } from '../models/BaseResponseLoginUserVO';
import type { BaseResponseLong } from '../models/BaseResponseLong';
import type { BaseResponsePasswordForgotVO } from '../models/BaseResponsePasswordForgotVO';
import type { BaseResponsePowChallengeVO } from '../models/BaseResponsePowChallengeVO';
import type { BaseResponseTempPasswordVO } from '../models/BaseResponseTempPasswordVO';
import type { EmailBindRequest } from '../models/EmailBindRequest';
import type { EmailCodeRequest } from '../models/EmailCodeRequest';
import type { PasswordForgotRequest } from '../models/PasswordForgotRequest';
import type { PasswordResetRequest } from '../models/PasswordResetRequest';
import type { UserLoginRequest } from '../models/UserLoginRequest';
import type { UserRegisterRequest } from '../models/UserRegisterRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class AccountControllerService {

    /**
     * @param requestBody 
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static userRegister(
requestBody: UserRegisterRequest,
): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/register',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static resetPassword(
requestBody: PasswordResetRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/password/reset',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePasswordForgotVO OK
     * @throws ApiError
     */
    public static forgotPassword(
requestBody: PasswordForgotRequest,
): CancelablePromise<BaseResponsePasswordForgotVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/password/forgot',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseLoginUserVO OK
     * @throws ApiError
     */
    public static userLogin(
requestBody: UserLoginRequest,
): CancelablePromise<BaseResponseLoginUserVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/login',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static sendEmailCode(
requestBody: EmailCodeRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/email/code',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static bindEmail(
requestBody: EmailBindRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/email/bind',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseTempPasswordVO OK
     * @throws ApiError
     */
    public static resetPasswordByAdmin(
requestBody: AdminPasswordResetRequest,
): CancelablePromise<BaseResponseTempPasswordVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/admin/password/reset',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param purpose 
     * @returns BaseResponsePowChallengeVO OK
     * @throws ApiError
     */
    public static getChallenge(
purpose: string = 'email',
): CancelablePromise<BaseResponsePowChallengeVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/challenge',
            query: {
                'purpose': purpose,
            },
        });
    }

}
