import {
  ImageControllerService,
  SystemSettingControllerService,
} from "../../generated";
import type {
  ImageCleanupRunVO,
  ImageLimits,
  ImageOverviewVO,
  ImageUsageVO,
  UserImageLimitRequest,
  UserImageLimitVO,
} from "../../generated";

/**
 * 图片：编辑器里粘贴、拖入、点按钮上传，后端返回站内地址（/img/…），直接写进 Markdown。
 * 上传前在浏览器里压缩：转成 WebP、宽度缩到 1600 以内，顺带去掉照片里的 EXIF（拍摄地点等）。
 * GIF 不压缩，保留动画。后端接口见后端仓库 docs/frontend/images.md
 */

/** note 笔记 / question 题面、题解 / avatar 头像 */
export type ImagePurpose = "note" | "question" | "avatar";

/** 系统上限：任何人单张都不能超过（和后端 image.hard-max-bytes 一致） */
export const HARD_MAX_BYTES = 10 * 1024 * 1024;

/** 原图太大就不去读了，免得把浏览器卡住 */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024;

/** 压缩后的宽度上限：正文区域没有更宽的地方 */
export const MAX_WIDTH = 1600;

/** 压缩后的像素上限：长截图按宽度缩完还太长时，再整体缩小 */
export const MAX_PIXELS = 16_000_000;

/** 单边上限（WebP 最大 16383） */
export const MAX_SIDE = 16_000;

const WEBP_QUALITY = 0.85;

const SUPPORTED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

export class ImageUploadError extends Error {
  /** 后端的错误码，前端自己判断出的错误没有 */
  code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "ImageUploadError";
    this.code = code;
  }
}

/** 给人看的大小：1.5MB、300KB */
export const formatBytes = (bytes: number): string => {
  const units: [number, string][] = [
    [1024 * 1024 * 1024, "GB"],
    [1024 * 1024, "MB"],
    [1024, "KB"],
  ];
  for (const [size, unit] of units) {
    if (bytes >= size) {
      const value = bytes / size;
      const text = value >= 100 ? value.toFixed(0) : value.toFixed(1);
      return `${text.replace(/\.0$/, "")}${unit}`;
    }
  }
  return `${bytes}B`;
};

/**
 * 压缩后的尺寸：宽度不超过 MAX_WIDTH，总像素不超过 MAX_PIXELS，单边不超过 MAX_SIDE；不放大
 */
export const fitImageSize = (
  width: number,
  height: number
): { width: number; height: number } => {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  let scale = Math.min(1, MAX_WIDTH / width);
  scale = Math.min(scale, Math.sqrt(MAX_PIXELS / (width * height)));
  scale = Math.min(scale, MAX_SIDE / width, MAX_SIDE / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

/** 压缩后的文件名：扩展名换成实际格式 */
export const renameForType = (name: string, type: string): string => {
  const extension =
    type === "image/webp"
      ? "webp"
      : type === "image/jpeg"
      ? "jpg"
      : type === "image/png"
      ? "png"
      : "gif";
  const base = name.replace(/\.[^./\\]*$/, "") || "image";
  return `${base}.${extension}`;
};

/** Markdown 里图片的说明文字：文件名去掉扩展名；剪贴板里的截图叫 image.png，改叫「图片」 */
export const altFromFileName = (name: string): string => {
  const base = name.replace(/\.[^./\\]*$/, "").trim();
  if (!base || /^image$/i.test(base)) return "图片";
  // [ ] \ 会弄坏图片的写法，| 后面跟数字会被当成宽度（|300）
  return base.replace(/[[\]\\|]/g, "");
};

const canvasToBlob = (
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * 上传前处理一张图：GIF 原样；其他转成 WebP（浏览器编不了 WebP 时 JPEG 转 JPEG、其余保持原样），
 * 按 fitImageSize 缩小。JPEG 一定重新编码（去掉 EXIF）；PNG / WebP 压完反而更大且不用缩小时用原图
 */
export const prepareImage = async (file: File): Promise<File> => {
  if (!SUPPORTED_TYPES.has(file.type)) {
    throw new ImageUploadError("只支持 PNG、JPEG、GIF、WebP 图片");
  }
  if (file.type === "image/gif") return file;
  if (file.size > MAX_SOURCE_BYTES) {
    throw new ImageUploadError(`图片过大（${formatBytes(file.size)}）`);
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ImageUploadError("无法读取图片");
  }
  const size = fitImageSize(bitmap.width, bitmap.height);
  const resized = size.width !== bitmap.width || size.height !== bitmap.height;
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();

  let blob = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
  if (!blob || blob.type !== "image/webp") {
    // 编不了 WebP 的浏览器：照片转 JPEG，截图保持 PNG
    const fallback = file.type === "image/jpeg" ? "image/jpeg" : "image/png";
    blob = await canvasToBlob(canvas, fallback, WEBP_QUALITY);
  }
  if (!blob) return file;
  if (!resized && file.type !== "image/jpeg" && blob.size >= file.size) {
    return file;
  }
  return new File([blob], renameForType(file.name, blob.type), {
    type: blob.type,
    lastModified: Date.now(),
  });
};

/** 发给后端，返回站内地址；出错时抛 ImageUploadError（message 可以直接显示） */
const sendImage = async (
  prepared: File,
  purpose: ImagePurpose
): Promise<string> => {
  if (prepared.size > HARD_MAX_BYTES) {
    throw new ImageUploadError(`图片超过 ${formatBytes(HARD_MAX_BYTES)}`);
  }
  let response;
  try {
    response = await ImageControllerService.upload(purpose, {
      file: prepared,
    });
  } catch {
    throw new ImageUploadError("上传失败");
  }
  if (response.code !== 0 || !response.data?.url) {
    throw new ImageUploadError(
      response.message || "上传失败",
      response.code ?? undefined
    );
  }
  return response.data.url;
};

/** 上传一张图（先压缩），返回站内地址 */
export const uploadImage = async (
  file: File,
  purpose: ImagePurpose
): Promise<string> => sendImage(await prepareImage(file), purpose);

/** 上传裁好的头像（services/avatarCrop.ts 画好的小方图），返回站内地址 */
export const uploadAvatar = (file: File): Promise<string> =>
  sendImage(file, "avatar");

/** 一张外站图片 */
export interface ExternalImage {
  url: string;
  host: string;
}

const MARKDOWN_IMAGE = /!\[[^\]]*\]\(\s*<?([^\s)>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const HTML_IMAGE = /<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi;

/**
 * 正文里来自别的网站的图片（http / https，且不是本站）：别人的网站删图、开防盗链之后会裂。
 * 代码块里的不算
 */
export const findExternalImages = (
  text: string,
  siteHost: string
): ExternalImage[] => {
  const withoutCode = text
    .replace(/```[\s\S]*?(```|$)/g, "")
    .replace(/`[^`\n]*`/g, "");
  const found = new Map<string, ExternalImage>();
  for (const pattern of [MARKDOWN_IMAGE, HTML_IMAGE]) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(withoutCode))) {
      const url = match[1];
      let host: string;
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          continue;
        }
        host = parsed.host;
      } catch {
        continue; // 相对地址（/img/… 等）是本站的
      }
      if (host === siteHost) continue;
      if (!found.has(url)) found.set(url, { url, host });
    }
  }
  return [...found.values()];
};

/** 我的图片用量；没登录或出错时 null */
export const loadImageUsage = async (): Promise<ImageUsageVO | null> => {
  try {
    const response = await ImageControllerService.getUsage();
    return response.code === 0 ? response.data ?? null : null;
  } catch {
    return null;
  }
};

/** 用量提示：80% 以上时提醒；管理员和没有上限时不提示 */
export const describeImageUsage = (
  usage: ImageUsageVO | null
): { text: string; warn: boolean } | null => {
  if (!usage || usage.unlimited || !usage.quotaBytes) return null;
  const used = usage.usedBytes ?? 0;
  return {
    text: `图片空间 ${formatBytes(used)} / ${formatBytes(usage.quotaBytes)}`,
    warn: used >= usage.quotaBytes * 0.8,
  };
};

const unwrap = <T>(
  response: { code?: number; data?: T; message?: string },
  fallback: string
): T => {
  if (response.code !== 0 || response.data === undefined) {
    throw new Error(response.message || fallback);
  }
  return response.data;
};

// ===== 图片管理（管理员） =====

export const loadImageOverview = async (): Promise<ImageOverviewVO> =>
  unwrap(await ImageControllerService.getOverview(), "概览没加载出来");

export const loadCleanupRuns = async (): Promise<ImageCleanupRunVO[]> =>
  unwrap(await ImageControllerService.listCleanupRuns(), "清理记录没加载出来");

export const runCleanupNow = async (): Promise<void> => {
  unwrap(await ImageControllerService.runCleanup(), "没能开始清理");
};

export const deleteImageByAdmin = async (url: string): Promise<void> => {
  unwrap(
    await ImageControllerService.deleteByAdmin({ url: url.trim() }),
    "删除失败"
  );
};

export const loadImageLimits = async (): Promise<ImageLimits> =>
  unwrap(
    await SystemSettingControllerService.getImageLimits(),
    "限额没加载出来"
  );

export const saveImageLimits = async (
  limits: ImageLimits
): Promise<ImageLimits> =>
  unwrap(
    await SystemSettingControllerService.updateImageLimits(limits),
    "保存失败"
  );

/**
 * 清理记录的结果：文字、色调，以及悬停时看的原因（没有就是空）。
 * 原因是系统写的（删不掉的原因、一次最多删 500 张、服务重启），不是谁填的备注
 */
export const describeCleanupRun = (
  run: ImageCleanupRunVO
): { label: string; tone: "ok" | "warn" | "bad" | "busy"; detail: string } => {
  const left = run.moreLeft ? "剩下的下次删" : "";
  switch (run.status) {
    case "running":
      return { label: "进行中", tone: "busy", detail: "" };
    case "failed":
      return { label: "失败", tone: "bad", detail: run.message || "" };
    case "interrupted":
      return { label: "中断", tone: "warn", detail: "服务重启时中断" };
    default:
      if (run.failedCount) {
        const reason = run.message || `${run.failedCount} 张没删掉`;
        return {
          label: "部分失败",
          tone: "warn",
          detail: [reason, left].filter(Boolean).join("；"),
        };
      }
      if (run.moreLeft) return { label: "未删完", tone: "ok", detail: left };
      return { label: "完成", tone: "ok", detail: "" };
  }
};

// ===== 上传限额：表单里用 MB，接口里是字节 =====

const MB = 1024 * 1024;

/** 限额表单；单独限额里空着的项是 undefined（用默认限额） */
export interface LimitForm {
  maxMb?: number;
  gifMaxMb?: number;
  dailyCount?: number;
  quotaMb?: number;
}

const toMb = (bytes: number | undefined | null, digits: number) => {
  if (bytes == null) return undefined;
  const scale = 10 ** digits;
  return Math.round((bytes / MB) * scale) / scale;
};

const toBytes = (mb: number | undefined) =>
  mb == null ? undefined : Math.round(mb * MB);

/** 单张上限保留一位小数（0.5MB），空间取整（MB） */
export const limitsToForm = (
  limits: ImageLimits | UserImageLimitVO | null | undefined
): LimitForm => ({
  maxMb: toMb(limits?.maxBytes, 1),
  gifMaxMb: toMb(limits?.gifMaxBytes, 1),
  dailyCount: limits?.dailyCount ?? undefined,
  quotaMb: toMb(limits?.quotaBytes, 0),
});

export const formToLimits = (form: LimitForm): ImageLimits => ({
  maxBytes: toBytes(form.maxMb),
  gifMaxBytes: toBytes(form.gifMaxMb),
  dailyCount: form.dailyCount,
  quotaBytes: toBytes(form.quotaMb),
});

// ===== 单独限额 =====

export const loadUserLimits = async (): Promise<UserImageLimitVO[]> =>
  unwrap(await ImageControllerService.listUserLimits(), "单独限额没加载出来");

/** 为空的项用默认限额，全部为空等于恢复默认 */
export const saveUserLimit = async (
  request: UserImageLimitRequest
): Promise<void> => {
  unwrap(await ImageControllerService.updateUserLimit(request), "保存失败");
};

export const removeUserLimit = async (
  userId: UserImageLimitVO["userId"]
): Promise<void> => {
  unwrap(
    await ImageControllerService.deleteUserLimit({ id: userId }),
    "没能恢复默认"
  );
};
