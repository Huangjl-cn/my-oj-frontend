/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseListChatUserVO } from '../models/BaseResponseListChatUserVO';
import type { BaseResponseListFriendPresenceVO } from '../models/BaseResponseListFriendPresenceVO';
import type { BaseResponseListFriendRequestVO } from '../models/BaseResponseListFriendRequestVO';
import type { BaseResponseListFriendVO } from '../models/BaseResponseListFriendVO';
import type { BaseResponseString } from '../models/BaseResponseString';
import type { BaseResponseUserCardVO } from '../models/BaseResponseUserCardVO';
import type { FriendRemarkRequest } from '../models/FriendRemarkRequest';
import type { FriendRequestHandleRequest } from '../models/FriendRequestHandleRequest';
import type { FriendTargetRequest } from '../models/FriendTargetRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class FriendControllerService {

    /**
     * 移出黑名单
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static unblockUser(
requestBody: FriendTargetRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/friend/unblock',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 申请加好友；返回 sent（等对方处理）或 friends（对方也申请过我，直接成为好友）
     * @param requestBody 
     * @returns BaseResponseString OK
     * @throws ApiError
     */
    public static sendFriendRequest(
requestBody: FriendTargetRequest,
): CancelablePromise<BaseResponseString> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/friend/request/send',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 通过或忽略一条好友申请（忽略不通知对方）
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static handleFriendRequest(
requestBody: FriendRequestHandleRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/friend/request/handle',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 改好友备注；空就去掉
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static setFriendRemark(
requestBody: FriendRemarkRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/friend/remark',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 删好友（两边都解除，不通知对方）
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static deleteFriend(
requestBody: FriendTargetRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/friend/delete',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 拉黑（同时删好友，不通知对方）
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static blockUser(
requestBody: FriendTargetRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/friend/block',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 按完整账号找人；没找到 data 为空
     * @param account 
     * @returns BaseResponseUserCardVO OK
     * @throws ApiError
     */
    public static searchUserByAccount(
account: string,
): CancelablePromise<BaseResponseUserCardVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/friend/search',
            query: {
                'account': account,
            },
        });
    }

    /**
     * 别人发给我的、待处理的好友申请
     * @returns BaseResponseListFriendRequestVO OK
     * @throws ApiError
     */
    public static listFriendRequests(): CancelablePromise<BaseResponseListFriendRequestVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/friend/request/list',
        });
    }

    /**
     * 好友的在线状态（我关了在线状态时为空）；之后的变化走推送的 presence 事件
     * @returns BaseResponseListFriendPresenceVO OK
     * @throws ApiError
     */
    public static listFriendPresence(): CancelablePromise<BaseResponseListFriendPresenceVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/friend/presence',
        });
    }

    /**
     * 我的好友，按名字排
     * @returns BaseResponseListFriendVO OK
     * @throws ApiError
     */
    public static listFriends(): CancelablePromise<BaseResponseListFriendVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/friend/list',
        });
    }

    /**
     * 我的黑名单
     * @returns BaseResponseListChatUserVO OK
     * @throws ApiError
     */
    public static listBlockedUsers(): CancelablePromise<BaseResponseListChatUserVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/friend/block/list',
        });
    }

}
