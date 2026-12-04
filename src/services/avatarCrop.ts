import { ImageUploadError } from "./image";

/**
 * 头像裁剪：图片放进正方形取景框里铺满（框里不留白），可以拖动、放大；
 * 框里看到的部分画成 AVATAR_SIZE 见方的 WebP 再上传。页面上显示成圆形
 */

/** 裁好的头像边长：页面上最大 88px，3 倍屏也够 */
export const AVATAR_SIZE = 256;

/** 最多放大到铺满时的几倍 */
export const MAX_ZOOM = 4;

const AVATAR_QUALITY = 0.9;

export interface ImageSize {
  width: number;
  height: number;
}

/** 图片在取景框里的样子：缩放倍数（相对原图像素），左上角在框里的位置（铺满时不大于 0） */
export interface CropView {
  scale: number;
  x: number;
  y: number;
}

/** 刚好铺满取景框的缩放倍数 */
export const coverScale = (image: ImageSize, frame: number): number =>
  frame / Math.min(image.width, image.height);

/** 拖动、缩放之后挪回来：框里一直是满的 */
export const clampView = (
  view: CropView,
  image: ImageSize,
  frame: number
): CropView => {
  const minX = frame - image.width * view.scale;
  const minY = frame - image.height * view.scale;
  return {
    scale: view.scale,
    x: Math.min(0, Math.max(minX, view.x)),
    y: Math.min(0, Math.max(minY, view.y)),
  };
};

/** 一开始：铺满、居中 */
export const initialView = (image: ImageSize, frame: number): CropView => {
  const scale = coverScale(image, frame);
  return {
    scale,
    x: (frame - image.width * scale) / 2,
    y: (frame - image.height * scale) / 2,
  };
};

/** 现在放大到了铺满时的几倍 */
export const zoomOf = (view: CropView, image: ImageSize, frame: number) =>
  view.scale / coverScale(image, frame);

/** 放大到铺满时的 zoom 倍（1～MAX_ZOOM），框中心对着的地方不动 */
export const zoomView = (
  view: CropView,
  zoom: number,
  image: ImageSize,
  frame: number
): CropView => {
  const limited = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const scale = coverScale(image, frame) * limited;
  const centerX = (frame / 2 - view.x) / view.scale;
  const centerY = (frame / 2 - view.y) / view.scale;
  return clampView(
    { scale, x: frame / 2 - centerX * scale, y: frame / 2 - centerY * scale },
    image,
    frame
  );
};

/** 拖动了 dx、dy（屏幕上的像素） */
export const moveView = (
  view: CropView,
  dx: number,
  dy: number,
  image: ImageSize,
  frame: number
): CropView =>
  clampView({ ...view, x: view.x + dx, y: view.y + dy }, image, frame);

/** 框里看到的是原图的哪一块（正方形，原图像素） */
export const cropRect = (view: CropView, frame: number) => ({
  x: -view.x / view.scale,
  y: -view.y / view.scale,
  size: frame / view.scale,
});

/**
 * 缩小的每一步：一次缩太多会发虚、起锯齿，先一半一半地缩，最后一步缩到 AVATAR_SIZE。
 * 比 AVATAR_SIZE 还小的图直接放大
 */
export const downscaleSteps = (size: number): number[] => {
  const steps: number[] = [];
  let current = size;
  while (current / 2 > AVATAR_SIZE) {
    current /= 2;
    steps.push(Math.round(current));
  }
  steps.push(AVATAR_SIZE);
  return steps;
};

const drawSquare = (
  source: CanvasImageSource,
  x: number,
  y: number,
  size: number,
  target: number
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = target;
  canvas.height = target;
  const context = canvas.getContext("2d");
  if (!context) throw new ImageUploadError("无法处理图片");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, x, y, size, size, 0, 0, target, target);
  return canvas;
};

const canvasToBlob = (
  canvas: HTMLCanvasElement,
  type: string
): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, AVATAR_QUALITY));

/** 把框里的部分画成头像文件：WebP，浏览器编不了 WebP 时用 PNG */
export const renderAvatar = async (
  source: CanvasImageSource,
  view: CropView,
  frame: number
): Promise<File> => {
  const rect = cropRect(view, frame);
  let canvas: HTMLCanvasElement | null = null;
  for (const target of downscaleSteps(rect.size)) {
    canvas = canvas
      ? drawSquare(canvas, 0, 0, canvas.width, target)
      : drawSquare(source, rect.x, rect.y, rect.size, target);
  }
  if (!canvas) throw new ImageUploadError("无法处理图片");

  let blob = await canvasToBlob(canvas, "image/webp");
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(canvas, "image/png");
  }
  if (!blob) throw new ImageUploadError("无法处理图片");
  const extension = blob.type === "image/webp" ? "webp" : "png";
  return new File([blob], `avatar.${extension}`, { type: blob.type });
};
