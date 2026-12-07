import type { Mock } from "vitest";

import { ImageControllerService } from "../../generated";
import {
  altFromFileName,
  describeCleanupRun,
  describeImageUsage,
  findExternalImages,
  fitImageSize,
  formatBytes,
  formToLimits,
  limitsToForm,
  prepareImage,
  renameForType,
  uploadAvatar,
  uploadImage,
} from "@/services/image";

vi.mock("../../generated", () => ({
  ImageControllerService: { upload: vi.fn(), getUsage: vi.fn() },
  SystemSettingControllerService: {},
}));

const MB = 1024 * 1024;

describe("image sizes", () => {
  it("formats bytes the short way", () => {
    expect(formatBytes(512)).toBe("512B");
    expect(formatBytes(300 * 1024)).toBe("300KB");
    expect(formatBytes(1.5 * MB)).toBe("1.5MB");
    expect(formatBytes(200 * MB)).toBe("200MB");
    expect(formatBytes(2 * 1024 * MB)).toBe("2GB");
  });

  it("shrinks wide images to 1600 across and never enlarges", () => {
    expect(fitImageSize(3200, 1800)).toEqual({ width: 1600, height: 900 });
    expect(fitImageSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitImageSize(0, 10)).toEqual({ width: 0, height: 0 });
  });

  it("keeps long screenshots readable but caps their pixels", () => {
    // 手机长截图：宽 1170 不用缩，太长时整体缩到 1600 万像素以内
    const tall = fitImageSize(1170, 20000);
    expect(tall.width * tall.height).toBeLessThanOrEqual(16_000_000);
    expect(tall.width).toBeGreaterThan(800);
    expect(fitImageSize(1000, 30000).height).toBeLessThanOrEqual(16000);
  });
});

describe("file names", () => {
  it("renames to the real format", () => {
    expect(renameForType("截图 1.png", "image/webp")).toBe("截图 1.webp");
    expect(renameForType("photo.JPG", "image/jpeg")).toBe("photo.jpg");
    expect(renameForType("noext", "image/png")).toBe("noext.png");
  });

  it("uses the file name as the alt text, but not for clipboard images", () => {
    expect(altFromFileName("二叉树 [示意].png")).toBe("二叉树 示意");
    expect(altFromFileName("image.png")).toBe("图片");
    expect(altFromFileName(".png")).toBe("图片");
  });
});

describe("external images", () => {
  it("finds images from other sites and skips our own and code", () => {
    const text = [
      "![图](https://cdn.example.com/a.png)",
      '<img src="http://blog.example.org/b.jpg" width="300">',
      "![本站](/img/check/note/2026/12/0123456789abcdef0123456789abcdef.webp)",
      "![本站带域名](https://myoj.space/img/pub/question/2026/12/x.png)",
      '![带标题](https://cdn.example.com/a.png "同一张")',
      "```md\n![代码里的](https://code.example.com/c.png)\n```",
      "`![行内代码](https://inline.example.com/d.png)`",
      "![数据](data:image/png;base64,AAAA)",
    ].join("\n");

    expect(findExternalImages(text, "myoj.space")).toEqual([
      { url: "https://cdn.example.com/a.png", host: "cdn.example.com" },
      { url: "http://blog.example.org/b.jpg", host: "blog.example.org" },
    ]);
    expect(findExternalImages("", "myoj.space")).toEqual([]);
  });
});

describe("usage and cleanup wording", () => {
  it("shows the image space only for users with a quota", () => {
    expect(
      describeImageUsage({
        unlimited: false,
        usedBytes: 35 * MB,
        quotaBytes: 200 * MB,
      })
    ).toEqual({ text: "图片空间 35MB / 200MB", warn: false });
    expect(
      describeImageUsage({
        unlimited: false,
        usedBytes: 170 * MB,
        quotaBytes: 200 * MB,
      })?.warn
    ).toBe(true);
    expect(describeImageUsage({ unlimited: true, usedBytes: 1 })).toBeNull();
    expect(describeImageUsage(null)).toBeNull();
  });

  it("labels cleanup runs and keeps the reason for the tooltip", () => {
    expect(describeCleanupRun({ status: "done", failedCount: 0 })).toEqual({
      label: "完成",
      tone: "ok",
      detail: "",
    });
    expect(describeCleanupRun({ status: "done", moreLeft: true })).toEqual({
      label: "未删完",
      tone: "ok",
      detail: "剩下的下次删",
    });
    expect(
      describeCleanupRun({ status: "done", failedCount: 2, moreLeft: true })
    ).toEqual({
      label: "部分失败",
      tone: "warn",
      detail: "2 张没删掉；剩下的下次删",
    });
    expect(
      describeCleanupRun({ status: "failed", message: "OSS 连不上" })
    ).toEqual({ label: "失败", tone: "bad", detail: "OSS 连不上" });
    expect(describeCleanupRun({ status: "interrupted" }).label).toBe("中断");
    expect(describeCleanupRun({ status: "running" }).tone).toBe("busy");
  });

  it("turns limits into MB for the form and back", () => {
    const form = limitsToForm({
      maxBytes: 2.5 * MB,
      gifMaxBytes: 3 * MB,
      dailyCount: 0,
      quotaBytes: 200 * MB,
    });
    expect(form).toEqual({
      maxMb: 2.5,
      gifMaxMb: 3,
      dailyCount: 0,
      quotaMb: 200,
    });
    expect(formToLimits(form)).toEqual({
      maxBytes: 2.5 * MB,
      gifMaxBytes: 3 * MB,
      dailyCount: 0,
      quotaBytes: 200 * MB,
    });
  });

  it("leaves items of a personal limit empty when they follow the default", () => {
    expect(limitsToForm({ userId: 1, dailyCount: 5 })).toEqual({
      maxMb: undefined,
      gifMaxMb: undefined,
      dailyCount: 5,
      quotaMb: undefined,
    });
    expect(formToLimits({ quotaMb: 1024 })).toEqual({
      maxBytes: undefined,
      gifMaxBytes: undefined,
      dailyCount: undefined,
      quotaBytes: 1024 * MB,
    });
    expect(limitsToForm(null).maxMb).toBeUndefined();
  });
});

describe("upload", () => {
  const upload = ImageControllerService.upload as Mock;

  // 不能写成 () => upload.mockReset()：beforeEach 返回的函数会在测试结束后被当作清理函数调用
  beforeEach(() => {
    upload.mockReset();
  });

  it("refuses files that are not images before sending anything", async () => {
    const svg = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });

    await expect(prepareImage(svg)).rejects.toThrow(
      "只支持 PNG、JPEG、GIF、WebP 图片"
    );
    await expect(uploadImage(svg, "note")).rejects.toThrow();
    expect(upload).not.toHaveBeenCalled();
  });

  it("sends GIFs as they are and returns the site address", async () => {
    const gif = new File(["GIF89a"], "动图.gif", { type: "image/gif" });
    upload.mockResolvedValue({
      code: 0,
      data: { url: "/img/check/note/x.gif" },
    });

    await expect(uploadImage(gif, "note")).resolves.toBe(
      "/img/check/note/x.gif"
    );
    expect(upload).toHaveBeenCalledWith("note", { file: gif });
  });

  it("passes the backend's message on", async () => {
    const gif = new File(["GIF89a"], "a.gif", { type: "image/gif" });
    upload.mockResolvedValue({ code: 40030, message: "今日上传已达 50 张" });

    await expect(uploadImage(gif, "question")).rejects.toThrow(
      "今日上传已达 50 张"
    );

    upload.mockRejectedValue(new Error("Network Error"));
    await expect(uploadImage(gif, "question")).rejects.toThrow("上传失败");
  });

  it("sends a cropped avatar as it is", async () => {
    const avatar = new File(["RIFF"], "avatar.webp", { type: "image/webp" });
    const url = "/img/pub/avatar/2026/12/0123456789abcdef0123456789abcdef.webp";
    upload.mockResolvedValue({ code: 0, data: { url } });

    await expect(uploadAvatar(avatar)).resolves.toBe(url);
    expect(upload).toHaveBeenCalledWith("avatar", { file: avatar });
  });
});
