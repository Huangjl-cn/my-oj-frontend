import axios from "axios";

import { OpenAPI } from "../../generated";

axios.defaults.withCredentials = true;
OpenAPI.BASE = "/api";
OpenAPI.WITH_CREDENTIALS = true;
OpenAPI.CREDENTIALS = "include";

type UnauthorizedHandler = () => void | Promise<void>;

let unauthorizedHandler: UnauthorizedHandler | undefined;

export const setUnauthorizedHandler = (handler: UnauthorizedHandler) => {
  unauthorizedHandler = handler;
};

const handleUnauthorized = () => void unauthorizedHandler?.();

axios.interceptors.response.use(
  (response) => {
    if (response.data?.code === 40101) handleUnauthorized();
    return response;
  },
  (error) => {
    // nginx 限频（429，code 42950）、请求体太大（413，code 40000）：body 和后端的错误一样，
    // 当成普通的业务错误交回去，各处照常显示 message
    const refused = error.response;
    if (
      (refused?.status === 429 || refused?.status === 413) &&
      typeof refused.data?.code === "number"
    ) {
      return { ...refused, status: 200, statusText: "OK" };
    }
    if (
      error.response?.status === 401 ||
      error.response?.data?.code === 40101
    ) {
      handleUnauthorized();
    }
    return Promise.reject(error);
  }
);
