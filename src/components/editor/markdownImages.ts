import type { BytemdPlugin } from "bytemd";

/**
 * Markdown 里的图片：滚到附近才加载（loading="lazy"，图组里的已经定成 eager 就不动）、异步解码，
 * 不带来源页地址（外站看不到是谁在看，有的外站防盗链也认这个）。在 rehype 阶段给 img 加属性，编辑器预览和 MdViewer 都用。
 * 图片大小的写法（`|300`）也在这里读写，markdownFigures 和 markdownResize 都用
 */

// region 图片大小（Obsidian 的写法）

export interface ImageSize {
  alt: string;
  width: number | null;
  height: number | null;
}

/** 太大、太小的都不认，当作说明的一部分 */
const MIN_SIZE = 16;
const MAX_SIZE = 4000;

/** 拆开 `说明|300` / `说明|300x200` / `|300` */
export const parseImageAlt = (raw: string): ImageSize => {
  const match = /^(.*?)\s*\|\s*(\d+)(?:\s*[xX×]\s*(\d+))?\s*$/.exec(raw);
  if (!match) return { alt: raw, width: null, height: null };
  const width = Number(match[2]);
  const height = match[3] ? Number(match[3]) : null;
  const ok = (n: number) => n >= MIN_SIZE && n <= MAX_SIZE;
  if (!ok(width) || (height !== null && !ok(height))) {
    return { alt: raw, width: null, height: null };
  }
  return { alt: match[1], width, height };
};

/**
 * 图片下面显示的说明：作者写了才显示。以前上传时自动填的「图片」不算（现在上传不再自动填）
 */
export const captionOfAlt = (alt: string): string => {
  const text = alt.trim();
  return text === "图片" ? "" : text;
};

/** ![说明](地址) 的开头部分，后面的地址和标题原样保留 */
const IMAGE_HEAD = /^!\[([^\]]*)\]\(/;

/**
 * 把源码里 [start, end) 这张图改成宽 width（null = 去掉大小，恢复原始大小）。
 * 这一段已经不是一张图了（预览还没跟上编辑），返回 null
 */
export const resizeImageSource = (
  source: string,
  start: number,
  end: number,
  width: number | null
): string | null => {
  const piece = source.slice(start, end);
  const match = IMAGE_HEAD.exec(piece);
  if (!match || !piece.endsWith(")")) return null;
  const { alt } = parseImageAlt(match[1]);
  const size = width === null ? "" : `|${Math.round(width)}`;
  return `![${alt}${size}](${piece.slice(match[0].length)}`;
};

// endregion

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

export const decorateImages = (node: HastNode): void => {
  if (node.type === "element" && node.tagName === "img") {
    node.properties = {
      ...node.properties,
      loading: node.properties?.loading ?? "lazy",
      decoding: "async",
      referrerPolicy: "no-referrer",
    };
  }
  node.children?.forEach(decorateImages);
};

export default function markdownImages(): BytemdPlugin {
  return {
    rehype: (processor) =>
      processor.use(() => (tree: unknown) => {
        decorateImages(tree as HastNode);
      }),
  };
}
