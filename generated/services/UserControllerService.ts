/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseAdminUserVO } from '../models/BaseResponseAdminUserVO';
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseListUserRoleVO } from '../models/BaseResponseListUserRoleVO';
import type { BaseResponseLoginUserVO } from '../models/BaseResponseLoginUserVO';
import type { BaseResponseLong } from '../models/BaseResponseLong';
import type { BaseResponsePageAdminUserVO } from '../models/BaseResponsePageAdminUserVO';
import type { BaseResponsePageCompareQuestionVO } from '../models/BaseResponsePageCompareQuestionVO';
import type { BaseResponsePageUserVO } from '../models/BaseResponsePageUserVO';
import type { BaseResponseUserCardVO } from '../models/BaseResponseUserCardVO';
import type { BaseResponseUserHomeVO } from '../models/BaseResponseUserHomeVO';
import type { BaseResponseUserVO } from '../models/BaseResponseUserVO';
import type { DeleteRequest } from '../models/DeleteRequest';
import type { UserAddRequest } from '../models/UserAddRequest';
import type { UserLoginRequest } from '../models/UserLoginRequest';
import type { UserPasswordUpdateRequest } from '../models/UserPasswordUpdateRequest';
import type { UserQueryRequest } from '../models/UserQueryRequest';
import type { UserRegisterRequest } from '../models/UserRegisterRequest';
import type { UserUpdateMyRequest } from '../models/UserUpdateMyRequest';
import type { UserUpdateRequest } from '../models/UserUpdateRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class UserControllerService {

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static updateUser(
requestBody: UserUpdateRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/update',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static updateMyPassword(
requestBody: UserPasswordUpdateRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/update/password',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static updateMyUser(
requestBody: UserUpdateMyRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/update/my',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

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
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static userLogout(): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/logout',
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
     * @returns BaseResponsePageAdminUserVO OK
     * @throws ApiError
     */
    public static listUserByPage(
requestBody: UserQueryRequest,
): CancelablePromise<BaseResponsePageAdminUserVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/list/page',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageUserVO OK
     * @throws ApiError
     */
    public static listUserVoByPage(
requestBody: UserQueryRequest,
): CancelablePromise<BaseResponsePageUserVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/list/page/vo',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static deleteUser(
requestBody: DeleteRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/delete',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static addUser(
requestBody: UserAddRequest,
): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/user/add',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @returns BaseResponseListUserRoleVO OK
     * @throws ApiError
     */
    public static getSupportedRoles(): CancelablePromise<BaseResponseListUserRoleVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/supported-roles',
        });
    }

    /**
     * @param id 
     * @returns BaseResponseUserHomeVO OK
     * @throws ApiError
     */
    public static getUserHome(
id: number,
): CancelablePromise<BaseResponseUserHomeVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/home',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @param kind 
     * @param current 
     * @param pageSize 
     * @returns BaseResponsePageCompareQuestionVO OK
     * @throws ApiError
     */
    public static compareUserSolved(
id: number,
kind: string,
current: number = 1,
pageSize: number = 20,
): CancelablePromise<BaseResponsePageCompareQuestionVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/home/compare',
            query: {
                'id': id,
                'kind': kind,
                'current': current,
                'pageSize': pageSize,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseAdminUserVO OK
     * @throws ApiError
     */
    public static getUserById(
id: number,
): CancelablePromise<BaseResponseAdminUserVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/get',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseUserVO OK
     * @throws ApiError
     */
    public static getUserVoById(
id: number,
): CancelablePromise<BaseResponseUserVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/get/vo',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @returns BaseResponseLoginUserVO OK
     * @throws ApiError
     */
    public static getLoginUser(): CancelablePromise<BaseResponseLoginUserVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/get/login',
        });
    }

    /**
     * @param id 
     * @returns BaseResponseUserCardVO OK
     * @throws ApiError
     */
    public static getUserCard(
id: number,
): CancelablePromise<BaseResponseUserCardVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/user/card',
            query: {
                'id': id,
            },
        });
    }

}
