/* generated using openapi-typescript-codegen -- do no edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */

/**
 * 图片清理记录
 */
export type ImageCleanupRunVO = {
    id?: number;
    /**
     * schedule 每天定时 / manual 管理员手动
     */
    triggerType?: string;
    /**
     * 手动清理的管理员
     */
    operatorName?: string;
    /**
     * running 进行中 / done 完成 / failed 出错 / interrupted 服务重启中断了
     */
    status?: string;
    deletedCount?: number;
    freedBytes?: number;
    /**
     * 删失败的张数，下次再删
     */
    failedCount?: number;
    /**
     * 一次没删完，剩下的下次删
     */
    moreLeft?: boolean;
    /**
     * 出错的原因
     */
    message?: string;
    startTime?: string;
    endTime?: string;
};
