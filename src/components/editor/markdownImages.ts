import type { BytemdPlugin } from "bytemd";

/**
 * Markdown 里的图片：滚到附近才加载（loading="lazy"）、异步解码，不带来源页地址（外站看不到是谁在看，
 * 有的外站防盗链也认这个）。在 rehype 阶段给 img 加属性，编辑器预览和 MdViewer 都用
 */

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
      loading: "lazy",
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
