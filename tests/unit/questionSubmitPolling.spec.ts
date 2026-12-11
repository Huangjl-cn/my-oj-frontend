import { QuestionSubmitVO } from "../../generated";
import {
  createQuestionSubmitPoller,
  nextPollDelay,
  QUESTION_SUBMIT_POLL_STEPS,
  QUESTION_SUBMIT_POLL_TIMEOUT,
} from "@/services/questionSubmitPolling";
import { QuestionSubmitRequest } from "@/services/questionSubmit";
import { ApiId } from "@/services/apiId";

const flushPromises = async () => {
  await Promise.resolve();
  await Promise.resolve();
};

const resolvedRequest = (submission: QuestionSubmitVO) => ({
  promise: Promise.resolve(submission),
  cancel: vi.fn(),
});

describe("question submit polling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("covers the backend 60 second sandbox timeout and stops after 5 minutes", () => {
    expect(QUESTION_SUBMIT_POLL_TIMEOUT).toBeGreaterThanOrEqual(75000);
    expect(QUESTION_SUBMIT_POLL_TIMEOUT).toBe(300000);
  });

  it("passes a Long submission ID to the request without numeric coercion", () => {
    const submitId = "2013621883695575042";
    const request = vi.fn<(submitId: ApiId) => QuestionSubmitRequest>(() => ({
      promise: new Promise<QuestionSubmitVO | undefined>(() => undefined),
      cancel: vi.fn(),
    }));
    const polling = createQuestionSubmitPoller({
      request,
      onUpdate: vi.fn(),
    });

    polling.start(submitId);

    expect(request).toHaveBeenCalledWith(submitId);
    polling.stop();
  });

  it("polls through statuses 0 and 1, then stops on status 2 Wrong Answer", async () => {
    const request = vi
      .fn<(submitId: ApiId) => QuestionSubmitRequest>()
      .mockReturnValueOnce(resolvedRequest({ status: 0 }))
      .mockReturnValueOnce(resolvedRequest({ status: 1 }))
      .mockReturnValueOnce(
        resolvedRequest({
          status: 2,
          judgeInfo: { message: "Wrong Answer\n用例: 1" },
        })
      );
    const onUpdate = vi.fn();
    const polling = createQuestionSubmitPoller({
      request,
      onUpdate,
      interval: 10,
    });

    polling.start(42);
    await flushPromises();
    vi.advanceTimersByTime(10);
    await flushPromises();
    vi.advanceTimersByTime(10);
    await flushPromises();
    vi.advanceTimersByTime(100);

    expect(request).toHaveBeenCalledTimes(3);
    expect(onUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 2 })
    );
  });

  it("stops immediately on status 3", async () => {
    const request = vi.fn(() => resolvedRequest({ status: 3 }));
    const polling = createQuestionSubmitPoller({
      request,
      onUpdate: vi.fn(),
      interval: 10,
    });

    polling.start(42);
    await flushPromises();
    vi.advanceTimersByTime(100);

    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not keep polling an unknown submission status", async () => {
    const request = vi.fn(() => resolvedRequest({ status: 4 }));
    const polling = createQuestionSubmitPoller({
      request,
      onUpdate: vi.fn(),
      interval: 10,
    });

    polling.start(42);
    await flushPromises();
    vi.advanceTimersByTime(100);

    expect(request).toHaveBeenCalledTimes(1);
  });

  it("cancels the active request when stopped", () => {
    const cancel = vi.fn();
    const request = vi.fn(() => ({
      promise: new Promise<QuestionSubmitVO | undefined>(() => undefined),
      cancel,
    }));
    const polling = createQuestionSubmitPoller({
      request,
      onUpdate: vi.fn(),
    });

    polling.start(42);
    polling.stop();

    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it("stops at the overall timeout after a pending result", async () => {
    const request = vi.fn(() => resolvedRequest({ status: 0 }));
    const onTimeout = vi.fn();
    const polling = createQuestionSubmitPoller({
      request,
      onUpdate: vi.fn(),
      onTimeout,
      interval: 10,
      timeout: 5,
    });

    polling.start(42);
    await flushPromises();
    vi.advanceTimersByTime(10);
    await flushPromises();

    expect(request).toHaveBeenCalledTimes(1);
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("waits 3, 5, then 10 seconds between polls", async () => {
    expect(QUESTION_SUBMIT_POLL_STEPS).toEqual([3000, 5000, 10000]);
    const request = vi.fn(() => resolvedRequest({ status: 1 }));
    const polling = createQuestionSubmitPoller({ request, onUpdate: vi.fn() });

    polling.start(42);
    await flushPromises();
    expect(request).toHaveBeenCalledTimes(1);
    for (const [wait, calls] of [
      [2999, 1],
      [1, 2],
      [5000, 3],
      [10000, 4],
      [10000, 5],
    ]) {
      vi.advanceTimersByTime(wait);
      await flushPromises();
      expect(request).toHaveBeenCalledTimes(calls);
    }
    polling.stop();
  });

  it("backs off on errors, up to 30 seconds", () => {
    expect(nextPollDelay(QUESTION_SUBMIT_POLL_STEPS, 0, 0)).toBe(3000);
    expect(nextPollDelay(QUESTION_SUBMIT_POLL_STEPS, 0, 1)).toBe(6000);
    expect(nextPollDelay(QUESTION_SUBMIT_POLL_STEPS, 1, 2)).toBe(20000);
    expect(nextPollDelay(QUESTION_SUBMIT_POLL_STEPS, 5, 3)).toBe(30000);
    expect(nextPollDelay(QUESTION_SUBMIT_POLL_STEPS, 9, 0)).toBe(10000);
  });

  it("polls right away when nudged by a push", async () => {
    const request = vi
      .fn<(submitId: ApiId) => QuestionSubmitRequest>()
      .mockReturnValueOnce(resolvedRequest({ status: 1 }))
      .mockReturnValueOnce(resolvedRequest({ status: 2 }));
    const onUpdate = vi.fn();
    const polling = createQuestionSubmitPoller({ request, onUpdate });

    polling.start(42);
    await flushPromises();
    polling.nudge();
    await flushPromises();

    expect(request).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 2 })
    );
    // 判完了：不再查
    vi.advanceTimersByTime(60000);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("a push during a request polls again as soon as it returns", async () => {
    let answer: (value: QuestionSubmitVO) => void = () => undefined;
    const request = vi
      .fn<(submitId: ApiId) => QuestionSubmitRequest>()
      .mockReturnValueOnce({
        promise: new Promise((resolve) => {
          answer = resolve;
        }),
        cancel: vi.fn(),
      })
      .mockReturnValueOnce(resolvedRequest({ status: 2 }));
    const polling = createQuestionSubmitPoller({ request, onUpdate: vi.fn() });

    polling.start(42);
    polling.nudge();
    expect(request).toHaveBeenCalledTimes(1);
    answer({ status: 1 });
    await flushPromises();
    await flushPromises();

    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not poll while the page is hidden and polls when it comes back", async () => {
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("visible");
    try {
      const request = vi.fn(() => resolvedRequest({ status: 1 }));
      const polling = createQuestionSubmitPoller({
        request,
        onUpdate: vi.fn(),
      });

      polling.start(42);
      await flushPromises();
      visibility.mockReturnValue("hidden");
      vi.advanceTimersByTime(60000);
      await flushPromises();
      expect(request).toHaveBeenCalledTimes(1);

      visibility.mockReturnValue("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      await flushPromises();
      expect(request).toHaveBeenCalledTimes(2);
      polling.stop();
    } finally {
      visibility.mockRestore();
    }
  });

  it("a push saying it is finished goes straight for the result", async () => {
    const queueRequest = vi.fn(() => ({
      promise: Promise.resolve({ status: 1 }),
      cancel: vi.fn(),
    }));
    const request = vi.fn(() => resolvedRequest({ status: 2 }));
    const polling = createQuestionSubmitPoller({
      request,
      queueRequest,
      onUpdate: vi.fn(),
    });

    polling.start(42);
    await flushPromises();
    expect(queueRequest).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();

    polling.nudge(true);
    await flushPromises();
    await flushPromises();
    expect(queueRequest).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
