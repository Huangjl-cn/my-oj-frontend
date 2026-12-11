import "@/plugins/axios";
import axios from "axios";
import { OpenAPI } from "../../generated";

describe("generated API runtime configuration", () => {
  it("uses the application proxy and sends session credentials", () => {
    expect(OpenAPI.BASE).toBe("/api");
    expect(OpenAPI.WITH_CREDENTIALS).toBe(true);
    expect(OpenAPI.CREDENTIALS).toBe("include");
  });
});

describe("rate limits from nginx", () => {
  type Rejected = (error: unknown) => unknown;
  const rejected = () =>
    (
      axios.interceptors.response as unknown as {
        handlers: Array<{ rejected: Rejected } | null>;
      }
    ).handlers.find((handler) => handler)?.rejected as Rejected;

  it("turns a 429 with our error body into a normal failed response", async () => {
    const response = await rejected()({
      response: {
        status: 429,
        data: { code: 42950, message: "请求太频繁，稍后再试", data: null },
      },
    });
    expect(response).toMatchObject({
      status: 200,
      data: { code: 42950, message: "请求太频繁，稍后再试" },
    });
  });

  it("does the same for a body nginx found too large", async () => {
    const response = await rejected()({
      response: { status: 413, data: { code: 40000, message: "内容太大" } },
    });
    expect(response).toMatchObject({ status: 200, data: { code: 40000 } });
  });

  it("still rejects other errors", async () => {
    const error = { response: { status: 502, data: "bad gateway" } };
    await expect(rejected()(error)).rejects.toBe(error);
  });
});
