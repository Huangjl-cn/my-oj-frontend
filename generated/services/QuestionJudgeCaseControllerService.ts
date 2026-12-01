/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BaseResponseQuestionJudgeCaseVO } from '../models/BaseResponseQuestionJudgeCaseVO';
import type { BaseResponseStandardRunVO } from '../models/BaseResponseStandardRunVO';
import type { BaseResponseString } from '../models/BaseResponseString';
import type { StandardRunRequest } from '../models/StandardRunRequest';

import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';

export class QuestionJudgeCaseControllerService {

    /**
     * @param requestBody 
     * @returns BaseResponseString OK
     * @throws ApiError
     */
    public static startStandardRun(
requestBody: StandardRunRequest,
): CancelablePromise<BaseResponseString> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/question/judge-case/standard-run',
            body: requestBody,
            mediaType: 'application/json',
        });
    }

    /**
     * @param taskId 
     * @param from 
     * @returns BaseResponseStandardRunVO OK
     * @throws ApiError
     */
    public static getStandardRun(
taskId: string,
from?: number,
): CancelablePromise<BaseResponseStandardRunVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/judge-case/standard-run/get',
            query: {
                'taskId': taskId,
                'from': from,
            },
        });
    }

    /**
     * @param id 
     * @returns BaseResponseQuestionJudgeCaseVO OK
     * @throws ApiError
     */
    public static getJudgeCase(
id: number,
): CancelablePromise<BaseResponseQuestionJudgeCaseVO> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/question/judge-case/get',
            query: {
                'id': id,
            },
        });
    }

}
