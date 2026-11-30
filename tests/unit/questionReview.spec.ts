import type { Mock } from "vitest";

import { QuestionControllerService } from "../../generated";
import {
  countPendingReview,
  parseReviewFilter,
  reviewQuestion,
  reviewStatusOf,
} from "@/services/questionReview";

vi.mock("../../generated", () => ({
  QuestionControllerService: {
    reviewQuestion: vi.fn(),
    countPendingReview: vi.fn(),
  },
}));

const mockedReview = QuestionControllerService.reviewQuestion as Mock;
const mockedCount = QuestionControllerService.countPendingReview as Mock;

describe("question review", () => {
  beforeEach(() => vi.resetAllMocks());

  it("reads the review status, treating unknown values as approved", () => {
    expect(reviewStatusOf(0)).toBe("pending");
    expect(reviewStatusOf(1)).toBe("approved");
    expect(reviewStatusOf(2)).toBe("rejected");
    expect(reviewStatusOf(undefined)).toBe("approved");
  });

  it("reads the filter from the address bar", () => {
    expect(parseReviewFilter("pending")).toBe("pending");
    expect(parseReviewFilter(["pending"])).toBe("all");
    expect(parseReviewFilter("whatever")).toBe("all");
  });

  it("approves, and rejects only with a short reason", async () => {
    mockedReview.mockResolvedValue({ code: 0, data: true });

    await reviewQuestion("7", true, "ignored");
    expect(mockedReview).toHaveBeenLastCalledWith({
      id: "7",
      approved: true,
      message: undefined,
    });

    await reviewQuestion("7", false, "  用例太少 ");
    expect(mockedReview).toHaveBeenLastCalledWith({
      id: "7",
      approved: false,
      message: "用例太少",
    });

    await expect(reviewQuestion("7", false, "  ")).rejects.toThrow("理由");
    await expect(reviewQuestion("7", false, "很".repeat(201))).rejects.toThrow(
      "200"
    );
    expect(mockedReview).toHaveBeenCalledTimes(2);
  });

  it("passes on the backend's message when reviewing fails", async () => {
    mockedReview.mockResolvedValue({ code: 40400, message: "题目不存在" });

    await expect(reviewQuestion("7", true)).rejects.toThrow("题目不存在");
  });

  it("counts the questions waiting for review", async () => {
    mockedCount.mockResolvedValue({ code: 0, data: "3" });
    await expect(countPendingReview()).resolves.toBe(3);

    mockedCount.mockResolvedValue({ code: 40101, message: "无权限" });
    await expect(countPendingReview()).rejects.toThrow("无权限");
  });
});
