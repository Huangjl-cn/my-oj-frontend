/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseChatMessageVO } from '../models/BaseResponseChatMessageVO';
import type { BaseResponseChatUnreadVO } from '../models/BaseResponseChatUnreadVO';
import type { BaseResponseConversationVO } from '../models/BaseResponseConversationVO';
import type { BaseResponseListChatMessageVO } from '../models/BaseResponseListChatMessageVO';
import type { BaseResponseListChatReactionVO } from '../models/BaseResponseListChatReactionVO';
import type { BaseResponseListConversationVO } from '../models/BaseResponseListConversationVO';
import type { ChatConversationUpdateRequest } from '../models/ChatConversationUpdateRequest';
import type { ChatOpenRequest } from '../models/ChatOpenRequest';
import type { ChatReactRequest } from '../models/ChatReactRequest';
import type { ChatReadRequest } from '../models/ChatReadRequest';
import type { ChatRecallRequest } from '../models/ChatRecallRequest';
import type { ChatSendRequest } from '../models/ChatSendRequest';
import type { DeleteRequest } from '../models/DeleteRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class ChatControllerService {

    /**
     * 读到了某条消息
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static markChatRead(
requestBody: ChatReadRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/read',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 发消息：文字，或者 OJ 表情（sticker）
     * @param requestBody 
     * @returns BaseResponseChatMessageVO OK
     * @throws ApiError
     */
    public static sendChatMessage(
requestBody: ChatSendRequest,
): CancelablePromise<BaseResponseChatMessageVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/message/send',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 撤回自己的消息（发出后 2 分钟内）
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static recallChatMessage(
requestBody: ChatRecallRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/message/recall',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 表情回应：每人对一条消息只留一个，换一个就替换，emoji 为空是取消；返回这条消息现在全部的回应
     * @param requestBody 
     * @returns BaseResponseListChatReactionVO OK
     * @throws ApiError
     */
    public static reactChatMessage(
requestBody: ChatReactRequest,
): CancelablePromise<BaseResponseListChatReactionVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/message/react',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 置顶、免打扰
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static updateChatConversation(
requestBody: ChatConversationUpdateRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/conversation/update',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 打开和某个人的会话（没有就建一个，对方在我发消息前看不到）
     * @param requestBody 
     * @returns BaseResponseConversationVO OK
     * @throws ApiError
     */
    public static openChatConversation(
requestBody: ChatOpenRequest,
): CancelablePromise<BaseResponseConversationVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/conversation/open',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 删除会话（只删我这边）
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static deleteChatConversation(
requestBody: DeleteRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/chat/conversation/delete',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * 侧栏红点：未读条数、小圆点、陌生人消息、好友申请
     * @returns BaseResponseChatUnreadVO OK
     * @throws ApiError
     */
    public static getChatUnread(): CancelablePromise<BaseResponseChatUnreadVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/unread',
        });
    }

    /**
     * 分享过的：会话里没撤回的卡片，新的在前；type 为空是全部，beforeId 往前翻
     * @param conversationId 
     * @param type 
     * @param beforeId 
     * @param limit 
     * @returns BaseResponseListChatMessageVO OK
     * @throws ApiError
     */
    public static listChatShared(
conversationId: number,
type?: string,
beforeId?: number,
limit?: number,
): CancelablePromise<BaseResponseListChatMessageVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/shared',
            query: {
                'conversationId': conversationId,
                'type': type,
                'beforeId': beforeId,
                'limit': limit,
            },
        });
    }

    /**
     * 消息：afterId 取它之后的（补拉），否则取 beforeId 之前的（往上翻），都按时间正序
     * @param conversationId 
     * @param beforeId 
     * @param afterId 
     * @param limit 
     * @returns BaseResponseListChatMessageVO OK
     * @throws ApiError
     */
    public static listChatMessages(
conversationId: number,
beforeId?: number,
afterId?: number,
limit?: number,
): CancelablePromise<BaseResponseListChatMessageVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/message/list',
            query: {
                'conversationId': conversationId,
                'beforeId': beforeId,
                'afterId': afterId,
                'limit': limit,
            },
        });
    }

    /**
     * 我的会话：置顶的在前，其余按最后一条消息的时间
     * @returns BaseResponseListConversationVO OK
     * @throws ApiError
     */
    public static listChatConversations(): CancelablePromise<BaseResponseListConversationVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/conversation/list',
        });
    }

    /**
     * 一个会话
     * @param id 
     * @returns BaseResponseConversationVO OK
     * @throws ApiError
     */
    public static getChatConversation(
id: number,
): CancelablePromise<BaseResponseConversationVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/chat/conversation/get',
            query: {
                'id': id,
            },
        });
    }

}
