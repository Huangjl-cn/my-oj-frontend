/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseBoolean } from '../models/BaseResponseBoolean';
import type { BaseResponseLearningStatsVO } from '../models/BaseResponseLearningStatsVO';
import type { BaseResponseListQuestionStarterCodeVO } from '../models/BaseResponseListQuestionStarterCodeVO';
import type { BaseResponseListQuestionTagVO } from '../models/BaseResponseListQuestionTagVO';
import type { BaseResponseListSupportedJudgeTypeVO } from '../models/BaseResponseListSupportedJudgeTypeVO';
import type { BaseResponseListSupportedLanguageVO } from '../models/BaseResponseListSupportedLanguageVO';
import type { BaseResponseLong } from '../models/BaseResponseLong';
import type { BaseResponsePageQuestion } from '../models/BaseResponsePageQuestion';
import type { BaseResponsePageQuestionSubmitGroupVO } from '../models/BaseResponsePageQuestionSubmitGroupVO';
import type { BaseResponsePageQuestionSubmitSummaryVO } from '../models/BaseResponsePageQuestionSubmitSummaryVO';
import type { BaseResponsePageQuestionSubmitVO } from '../models/BaseResponsePageQuestionSubmitVO';
import type { BaseResponsePageQuestionVO } from '../models/BaseResponsePageQuestionVO';
import type { BaseResponseQuestionManageVO } from '../models/BaseResponseQuestionManageVO';
import type { BaseResponseQuestionProgressVO } from '../models/BaseResponseQuestionProgressVO';
import type { BaseResponseQuestionSolutionVO } from '../models/BaseResponseQuestionSolutionVO';
import type { BaseResponseQuestionStarterCodeVO } from '../models/BaseResponseQuestionStarterCodeVO';
import type { BaseResponseQuestionSubmit } from '../models/BaseResponseQuestionSubmit';
import type { BaseResponseQuestionSubmitCaseVO } from '../models/BaseResponseQuestionSubmitCaseVO';
import type { BaseResponseQuestionSubmitQueueStatusVO } from '../models/BaseResponseQuestionSubmitQueueStatusVO';
import type { BaseResponseQuestionSubmitRankVO } from '../models/BaseResponseQuestionSubmitRankVO';
import type { BaseResponseQuestionSubmitVO } from '../models/BaseResponseQuestionSubmitVO';
import type { BaseResponseQuestionVO } from '../models/BaseResponseQuestionVO';
import type { BaseResponseSubmitCalendarVO } from '../models/BaseResponseSubmitCalendarVO';
import type { DeleteRequest } from '../models/DeleteRequest';
import type { QuestionAddRequest } from '../models/QuestionAddRequest';
import type { QuestionEditRequest } from '../models/QuestionEditRequest';
import type { QuestionQueryRequest } from '../models/QuestionQueryRequest';
import type { QuestionReviewRequest } from '../models/QuestionReviewRequest';
import type { QuestionSubmitAddRequest } from '../models/QuestionSubmitAddRequest';
import type { QuestionSubmitArchiveQueryRequest } from '../models/QuestionSubmitArchiveQueryRequest';
import type { QuestionSubmitGroupQueryRequest } from '../models/QuestionSubmitGroupQueryRequest';
import type { QuestionSubmitQueryRequest } from '../models/QuestionSubmitQueryRequest';
import type { QuestionUpdateRequest } from '../models/QuestionUpdateRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class QuestionControllerService {

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static updateQuestion(
requestBody: QuestionUpdateRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/update',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static reviewQuestion(
requestBody: QuestionReviewRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/review',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageQuestionSubmitSummaryVO OK
     * @throws ApiError
     */
    public static listMyQuestionSubmitByPage(
requestBody: QuestionSubmitQueryRequest,
): CancelablePromise<BaseResponsePageQuestionSubmitSummaryVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/question_submit/my/list/page',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageQuestionSubmitVO OK
     * @throws ApiError
     */
    public static listQuestionSubmitByPage(
requestBody: QuestionSubmitArchiveQueryRequest,
): CancelablePromise<BaseResponsePageQuestionSubmitVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/question_submit/list/page',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageQuestionSubmitGroupVO OK
     * @throws ApiError
     */
    public static listQuestionSubmitGroupByPage(
requestBody: QuestionSubmitGroupQueryRequest,
): CancelablePromise<BaseResponsePageQuestionSubmitGroupVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/question_submit/group/page',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static doQuestionSubmit(
requestBody: QuestionSubmitAddRequest,
): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/question_submit/do',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageQuestionVO OK
     * @throws ApiError
     */
    public static listMyQuestionVoByPage(
requestBody: QuestionQueryRequest,
): CancelablePromise<BaseResponsePageQuestionVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/my/list/page/vo',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageQuestion OK
     * @throws ApiError
     */
    public static listQuestionByPage(
requestBody: QuestionQueryRequest,
): CancelablePromise<BaseResponsePageQuestion> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/list/page',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponsePageQuestionVO OK
     * @throws ApiError
     */
    public static listQuestionVoByPage(
requestBody: QuestionQueryRequest,
): CancelablePromise<BaseResponsePageQuestionVO> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/list/page/vo',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static editQuestion(
requestBody: QuestionEditRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/edit',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseBoolean OK
     * @throws ApiError
     */
    public static deleteQuestion(
requestBody: DeleteRequest,
): CancelablePromise<BaseResponseBoolean> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/delete',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param requestBody 
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static addQuestion(
requestBody: QuestionAddRequest,
): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/add',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @returns BaseResponseListQuestionTagVO OK
     * @throws ApiError
     */
    public static listQuestionTags(): CancelablePromise<BaseResponseListQuestionTagVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/tags',
        });
    }

    /**
     * @returns BaseResponseListSupportedLanguageVO OK
     * @throws ApiError
     */
    public static getSupportedLanguages(): CancelablePromise<BaseResponseListSupportedLanguageVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/supported-languages',
        });
    }

    /**
     * @returns BaseResponseListSupportedJudgeTypeVO OK
     * @throws ApiError
     */
    public static getSupportedJudgeTypes(): CancelablePromise<BaseResponseListSupportedJudgeTypeVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/supported-judge-types',
        });
    }

    /**
     * @param questionId 
     * @param language 
     * @returns BaseResponseQuestionStarterCodeVO OK
     * @throws ApiError
     */
    public static getQuestionStarterCode(
questionId: number,
language: string,
): CancelablePromise<BaseResponseQuestionStarterCodeVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/starter-code',
            query: {
                'questionId': questionId,
                'language': language,
            },
        });
    }

    /**
     * @param questionId 
     * @returns BaseResponseListQuestionStarterCodeVO OK
     * @throws ApiError
     */
    public static listQuestionStarterCode(
questionId: number,
): CancelablePromise<BaseResponseListQuestionStarterCodeVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/starter-code/list',
            query: {
                'questionId': questionId,
            },
        });
    }

    /**
     * @param questionId 
     * @returns BaseResponseQuestionSolutionVO OK
     * @throws ApiError
     */
    public static getQuestionSolution(
questionId: number,
): CancelablePromise<BaseResponseQuestionSolutionVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/solution',
            query: {
                'questionId': questionId,
            },
        });
    }

    /**
     * @returns BaseResponseLong OK
     * @throws ApiError
     */
    public static countPendingReview(): CancelablePromise<BaseResponseLong> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/review/count',
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionSubmitRankVO OK
     * @throws ApiError
     */
    public static getQuestionSubmitRank(
id: number,
): CancelablePromise<BaseResponseQuestionSubmitRankVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/question_submit/rank',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionSubmitQueueStatusVO OK
     * @throws ApiError
     */
    public static getQuestionSubmitQueueStatus(
id: number,
): CancelablePromise<BaseResponseQuestionSubmitQueueStatusVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/question_submit/queue/status',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionSubmitVO OK
     * @throws ApiError
     */
    public static getMyQuestionSubmitById(
id: number,
): CancelablePromise<BaseResponseQuestionSubmitVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/question_submit/my/get',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionSubmit OK
     * @throws ApiError
     */
    public static getQuestionSubmitById(
id: number,
): CancelablePromise<BaseResponseQuestionSubmit> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/question_submit/get',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionSubmitCaseVO OK
     * @throws ApiError
     */
    public static getQuestionSubmitCase(
id: number,
): CancelablePromise<BaseResponseQuestionSubmitCaseVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/question_submit/case',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @returns BaseResponseLearningStatsVO OK
     * @throws ApiError
     */
    public static getMyLearningStats(): CancelablePromise<BaseResponseLearningStatsVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/progress/stats',
        });
    }

    /**
     * @returns BaseResponseQuestionProgressVO OK
     * @throws ApiError
     */
    public static getMyQuestionProgress(): CancelablePromise<BaseResponseQuestionProgressVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/progress/my',
        });
    }

    /**
     * @param days 
     * @returns BaseResponseSubmitCalendarVO OK
     * @throws ApiError
     */
    public static getMySubmitCalendar(
days: number = 365,
): CancelablePromise<BaseResponseSubmitCalendarVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/progress/calendar',
            query: {
                'days': days,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionManageVO OK
     * @throws ApiError
     */
    public static getQuestionById(
id: number,
): CancelablePromise<BaseResponseQuestionManageVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/get',
            query: {
                'id': id,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionVO OK
     * @throws ApiError
     */
    public static getQuestionVoById(
id: number,
): CancelablePromise<BaseResponseQuestionVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/get/vo',
            query: {
                'id': id,
            },
        });
    }

}
