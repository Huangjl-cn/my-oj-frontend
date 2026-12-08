import type { BytemdPlugin } from "bytemd";

import {
  DiagramKind,
  drawDiagram,
  el,
  HastNode,
  isDiagramKind,
  parseDiagram,
  text,
} from "@/components/editor/markdownDiagrams";
import { setupGalleries } from "@/components/editor/markdownGallery";
import {
  captionOfAlt,
  parseImageAlt,
} from "@/components/editor/markdownImages";
import { openLightboxFrom } from "@/components/editor/markdownLightbox";
import { setupImageResize } from "@/components/editor/markdownResize";

/**
 * Markdown 里的图（rehype，在 ByteMD 净化 HTML 之后执行；MdViewer 和编辑器预览都用）：
 *
 * - **调大小**：Obsidian 的写法 `![说明|300](地址)` 是宽 300，`|300x200` 是宽高；说明里的 `|300` 不显示。
 *   编辑器预览里拖图片右下角改大小（markdownResize），双击恢复原始大小。
 * - **画图**：```tree / ```list / ```grid / ```graph 画成 SVG（markdownDiagrams，图的排位置在 graphLayout）；画不出来时照旧显示代码，下面一行说原因。
 * - **图组**：紧挨着写（中间不空行）的图片和画的图合成一个框，左右切换（markdownGallery）。
 *   框的大小按这组里最大的那张定，切换时不变。空了行的照样单独显示。
 * - **说明**：图片的说明（`![说明](地址)`）、画的图的说明（```tree 示例 1）写了才显示在图下面；单独一行的图片也一样。
 * - **点开看大图**：点正文里的图片、画的图，全屏看（markdownLightbox）；图组里的可以接着左右切。编辑器预览里不点开。
 */

// region hast

const classNames = (node: HastNode): string[] => {
  const value = node.properties?.className;
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" ? value.split(/\s+/) : [];
};

const hasClass = (node: HastNode, name: string) =>
  classNames(node).includes(name);

const isElement = (node: HastNode, tagName?: string) =>
  node.type === "element" && (!tagName || node.tagName === tagName);

const isBlankText = (node: HastNode) =>
  node.type === "text" && !(node.value ?? "").trim();

const textOf = (node: HastNode): string =>
  node.type === "text"
    ? node.value ?? ""
    : (node.children ?? []).map(textOf).join("");

/** img：说明里的 `|300` 变成宽度，记下它在源码里的位置（拖动改大小时按位置改源码） */
const sizeImage = (node: HastNode) => {
  const props = node.properties ?? {};
  const size = parseImageAlt(String(props.alt ?? ""));
  const next: Record<string, unknown> = { ...props, alt: size.alt };
  if (size.width !== null) {
    next.width = size.width;
    next.dataWidth = size.width;
    // 写的宽度也放进 CSS 变量：笔记卡片里图片按高度缩小时，用它限制宽度
    next.style = `--md-img-width: ${size.width}px`;
  }
  if (size.width !== null && size.height !== null) {
    next.height = size.height;
    // 宽高都写了：按写的比例占位，图片在里面完整显示，不变形
    next.style = `${next.style}; aspect-ratio: ${size.width} / ${size.height}; object-fit: contain`;
  }
  const start = node.position?.start?.offset;
  const end = node.position?.end?.offset;
  if (start !== undefined && end !== undefined) {
    next.dataSrcStart = start;
    next.dataSrcEnd = end;
  }
  node.properties = next;
};

/** pre > code.language-tree 之类：画的是哪种图 */
const diagramKindOf = (node: HastNode): DiagramKind | null => {
  if (!isElement(node, "pre")) return null;
  const code = node.children?.find((child) => isElement(child, "code"));
  if (!code) return null;
  const name = classNames(code).find((cls) => cls.startsWith("language-"));
  const kind = name?.slice("language-".length).toLowerCase() ?? "";
  return isDiagramKind(kind) ? kind : null;
};

/** 代码块语言后面的文字（```tree 示例 1）当作图的说明；keepDiagramMeta 把它放在了 code 的 title 上 */
const metaOf = (pre: HastNode): string => {
  const code = pre.children?.find((child) => isElement(child, "code"));
  const meta = code?.properties?.title ?? code?.data?.meta;
  if (code?.properties) delete code.properties.title;
  return typeof meta === "string" ? meta.trim() : "";
};

interface MdastNode {
  type: string;
  lang?: string | null;
  meta?: string | null;
  data?: Record<string, unknown>;
  children?: MdastNode[];
}

/**
 * remark 阶段：代码块语言后面的文字（meta）在 ByteMD 转 HTML 时会丢掉，
 * 画图的代码块先把它放进 code 的 title（净化 HTML 时保留）
 */
const keepDiagramMeta = (node: MdastNode) => {
  if (
    node.type === "code" &&
    node.meta &&
    isDiagramKind((node.lang ?? "").toLowerCase())
  ) {
    const data = node.data ?? {};
    node.data = {
      ...data,
      hProperties: {
        ...(data.hProperties as Record<string, unknown> | undefined),
        title: node.meta,
      },
    };
  }
  node.children?.forEach(keepDiagramMeta);
};

/** 把画图的代码块换成画好的图；画不出来就留着代码块，下面一行说原因 */
const drawFigure = (pre: HastNode, kind: DiagramKind): HastNode => {
  const caption = metaOf(pre);
  const parsed = parseDiagram(kind, textOf(pre));
  if ("error" in parsed) {
    return {
      ...el("div", { className: ["md-diagram-failed"] }, [
        pre,
        el("p", { className: ["md-diagram-error"] }, [
          text(`画不出来：${parsed.error}`),
        ]),
      ]),
      position: pre.position,
    };
  }
  const drawn = drawDiagram(parsed.spec);
  const svg = drawn.svg;
  // 比栏宽的图先缩小（最小缩到四分之三，字还看得清），再宽就左右滑动
  svg.properties = {
    ...svg.properties,
    style: `max-width: ${drawn.width}px; min-width: ${Math.round(
      drawn.width * 0.75
    )}px`,
  };
  const children: HastNode[] = [svg];
  if (caption) {
    children.push(el("figcaption", {}, [text(caption)]));
  }
  return {
    ...el(
      "figure",
      {
        className: ["md-diagram"],
        dataKind: kind,
        dataWidth: drawn.width,
        dataCaption: caption || undefined,
      },
      children
    ),
    position: pre.position,
  };
};

const decorate = (parent: HastNode) => {
  const children = parent.children ?? [];
  children.forEach((child, index) => {
    if (child.type !== "element") return;
    if (child.tagName === "img") {
      sizeImage(child);
      return;
    }
    const kind = diagramKindOf(child);
    if (kind) {
      children[index] = drawFigure(child, kind);
      return;
    }
    if (child.tagName !== "pre" && child.tagName !== "svg") decorate(child);
  });
};

interface GalleryItem {
  /** 框里显示的东西：img，或画好的图的 svg */
  media: HastNode;
  caption: string;
}

/** 能进图组的块：只有图片的段落（每张图一项），或画好的图 */
const itemsOf = (node: HastNode): GalleryItem[] | null => {
  if (isElement(node, "figure") && hasClass(node, "md-diagram")) {
    const svg = node.children?.find((child) => isElement(child, "svg"));
    if (!svg) return null;
    return [
      { media: svg, caption: String(node.properties?.dataCaption ?? "") },
    ];
  }
  if (!isElement(node, "p")) return null;
  const children = node.children ?? [];
  const images = children.filter((child) => isElement(child, "img"));
  const onlyImages = children.every(
    (child) =>
      isElement(child, "img") || isElement(child, "br") || isBlankText(child)
  );
  if (!images.length || !onlyImages) return null;
  return images.map((img) => ({
    media: img,
    caption: captionOfAlt(String(img.properties?.alt ?? "")),
  }));
};

const CHEVRON = { left: "m15 18-6-6 6-6", right: "m9 18 6-6-6-6" };

const navButton = (side: "left" | "right") =>
  el(
    "button",
    {
      type: "button",
      className: ["md-gallery-nav", side === "left" ? "is-prev" : "is-next"],
      ariaLabel: side === "left" ? "上一张" : "下一张",
      disabled: side === "left" ? true : undefined,
    },
    [
      el(
        "svg",
        { viewBox: "0 0 24 24", width: 16, height: 16, ariaHidden: "true" },
        [el("path", { d: CHEVRON[side] })]
      ),
    ]
  );

/**
 * 一组图换成一个框。切换按钮放在框下面（和力扣一样），不压在图上。
 * 框里没显示的图也要早点加载（框的大小要等所有图的尺寸），所以不懒加载
 */
export const buildGallery = (items: GalleryItem[]): HastNode => {
  items.forEach(({ media }) => {
    if (isElement(media, "img")) {
      media.properties = { ...media.properties, loading: "eager" };
    }
  });
  return el(
    "div",
    {
      className: ["md-gallery"],
      tabIndex: 0,
      role: "group",
      ariaRoleDescription: "图组",
      ariaLabel: `图组，共 ${items.length} 张`,
    },
    [
      el("div", { className: ["md-gallery-stage"] }, [
        ...items.map((item, index) =>
          el(
            "div",
            {
              className:
                index === 0
                  ? ["md-gallery-item", "is-active"]
                  : ["md-gallery-item"],
              dataCaption: item.caption,
              ariaHidden: index === 0 ? undefined : "true",
            },
            [item.media]
          )
        ),
      ]),
      el("div", { className: ["md-gallery-foot"] }, [
        el("span", { className: ["md-gallery-caption"] }, [
          text(items[0].caption),
        ]),
        el("div", { className: ["md-gallery-pager"] }, [
          el("span", { className: ["md-gallery-count"] }, [
            text(`1 / ${items.length}`),
          ]),
          navButton("left"),
          navButton("right"),
        ]),
      ]),
    ]
  );
};

/**
 * 单独一张图片（只有这张图的段落）：写了说明就换成 figure，说明在图下面；没写就照旧
 */
const withCaption = (node: HastNode): HastNode => {
  const items = isElement(node, "p") ? itemsOf(node) : null;
  if (!items || items.length !== 1 || !items[0].caption) return node;
  return {
    ...el("figure", { className: ["md-figure"] }, [
      items[0].media,
      el("figcaption", {}, [text(items[0].caption)]),
    ]),
    position: node.position,
  };
};

interface Run {
  nodes: HastNode[];
  items: GalleryItem[];
  endLine: number;
}

/** 下一块紧接着上一块的下一行开始（中间没有空行） */
const follows = (run: Run, node: HastNode) =>
  node.position?.start?.line === run.endLine + 1;

const group = (parent: HastNode) => {
  const children = parent.children ?? [];
  const result: HastNode[] = [];
  let run: Run | null = null;
  let gap: HastNode[] = [];

  const flush = () => {
    if (run) {
      if (run.items.length >= 2) result.push(buildGallery(run.items));
      else result.push(...run.nodes.map(withCaption));
    }
    run = null;
    result.push(...gap);
    gap = [];
  };

  for (const child of children) {
    if (isBlankText(child)) {
      gap.push(child);
      continue;
    }
    const items = itemsOf(child);
    const endLine = child.position?.end?.line;
    if (!items || endLine === undefined) {
      flush();
      if (
        isElement(child) &&
        child.tagName !== "pre" &&
        child.tagName !== "svg" &&
        !hasClass(child, "md-diagram")
      ) {
        group(child);
      }
      result.push(child);
      continue;
    }
    if (run && follows(run, child)) {
      run.nodes.push(...gap, child);
      run.items.push(...items);
      run.endLine = endLine;
      gap = [];
      continue;
    }
    flush();
    run = { nodes: [child], items, endLine };
  }
  flush();
  parent.children = result;
};

/** 整个 hast 上：调图片大小、画图、合图组（导出给测试用） */
export const transformFigures = (tree: unknown) => {
  const root = tree as HastNode;
  decorate(root);
  group(root);
};

// endregion

// region 编辑器工具栏：画图

const TEMPLATES: { title: string; code: string }[] = [
  { title: "二叉树", code: "```tree\n[3,9,20,null,null,15,7]\n```" },
  { title: "链表", code: "```list\n[3,2,0,-4]\npos = 1\n```" },
  {
    title: "网格",
    code: "```grid\n[[1,1,0],[0,1,0],[1,0,1]]\nmark = [[0,0],[1,1]]\n```",
  },
  // 力扣 743 的例子：第三个数是权值，directed 是有向图（不要就删掉）
  { title: "图", code: "```graph\n[[2,1,1],[2,3,1],[3,4,1]]\ndirected\n```" },
  {
    // 两个代码块紧挨着（不空行）就合成一个框左右切换；代码块语言后面是说明
    title: "示例组",
    code: "```tree 示例 1\n[3,9,20,null,null,15,7]\n```\n```tree 示例 2\n[1,null,2]\n```",
  },
];

const DIAGRAM_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="5" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m10.6 7.2-3.3 8.5M13.4 7.2l3.3 8.5"/></svg>';

/** 只用到 CodeMirror 的这几样 */
export interface BlockEditor {
  getCursor(): { line: number; ch: number };
  getLine(line: number): string;
  replaceSelection(text: string): void;
  focus(): void;
}

/** 在光标处插一块（单独成段）：光标前有字就空一行再插，后面有字也空一行 */
export const insertBlock = (editor: BlockEditor, block: string) => {
  const cursor = editor.getCursor();
  const line = editor.getLine(cursor.line) ?? "";
  const before = line.slice(0, cursor.ch);
  const after = line.slice(cursor.ch);
  const previous = cursor.line > 0 ? editor.getLine(cursor.line - 1) ?? "" : "";
  const prefix = before.trim() ? "\n\n" : previous.trim() ? "\n" : "";
  const suffix = after.trim() ? "\n\n" : "\n";
  editor.replaceSelection(prefix + block + suffix);
  editor.focus();
};

// endregion

export interface FiguresOptions {
  /** 点图片、画的图打开大图；卡片里的摘要点了是打开整篇，关掉 */
  zoom?: boolean;
}

export default function markdownFigures(
  options: FiguresOptions = {}
): BytemdPlugin {
  const zoom = options.zoom ?? true;
  return {
    remark: (processor) =>
      processor.use(
        () => (tree: unknown) => keepDiagramMeta(tree as MdastNode)
      ),
    rehype: (processor) =>
      processor.use(() => (tree: unknown) => transformFigures(tree)),
    viewerEffect({ markdownBody }) {
      const stopGalleries = setupGalleries(markdownBody);
      // 编辑器的预览里点图是为了拖大小，不点开大图
      const editing = Boolean(markdownBody.closest(".bytemd-preview"));
      markdownBody.classList.toggle("no-zoom", editing || !zoom);
      const onClick = (event: MouseEvent) => {
        if (!editing && zoom) openLightboxFrom(event, markdownBody);
      };
      markdownBody.addEventListener("click", onClick);
      return () => {
        stopGalleries();
        markdownBody.removeEventListener("click", onClick);
      };
    },
    editorEffect(ctx) {
      return setupImageResize(ctx.root, ctx.editor as never);
    },
    actions: [
      {
        title: "画图",
        icon: DIAGRAM_ICON,
        handler: {
          type: "dropdown",
          actions: TEMPLATES.map((template) => ({
            title: template.title,
            handler: {
              type: "action",
              click(ctx) {
                insertBlock(
                  ctx.editor as unknown as BlockEditor,
                  template.code
                );
              },
            },
          })),
        },
      },
    ],
  };
}
