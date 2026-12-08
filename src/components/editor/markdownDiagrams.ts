/**
 * 「图的代码」：在 Markdown 里写 ```tree / ```list / ```grid，网站画成和正文同一种线条风格的 SVG，跟着深浅色走。
 * 写法和力扣的用例一样（层序数组），出题人直接贴用例；鸭鸭只认文字，也能读懂。
 *
 *     ```tree 示例 1          ← 代码块语言后面的文字是图的说明
 *     [3,9,20,null,null,15,7]
 *     ```
 *     ```list
 *     [3,2,0,-4]
 *     pos = 1                  ← 成环：最后一个节点接回第 1 个（从 0 数），-1 或不写就是不成环
 *     ```
 *     ```grid
 *     [[1,1,0],[0,1,0]]        ← 也可以一行一行写：1 1 0
 *     mark = [[0,0],[1,1]]     ← 高亮的格子（行, 列，从 0 数）
 *     ```
 *
 * 这里只有纯函数：读写法、排位置、生成 hast（ByteMD 净化 HTML 之后再插进去，所以可以直接放 SVG）。
 * 颜色、字体都在 markdownFigures.css 的类名上，画出来的图不写死颜色
 */

export type DiagramKind = "tree" | "list" | "grid";

export const DIAGRAM_KINDS: readonly DiagramKind[] = ["tree", "list", "grid"];

export const isDiagramKind = (value: string): value is DiagramKind =>
  (DIAGRAM_KINDS as readonly string[]).includes(value);

export interface TreeSpec {
  kind: "tree";
  /** 层序，null 是空位 */
  values: (string | null)[];
}

export interface ListSpec {
  kind: "list";
  values: string[];
  /** 最后一个节点接回哪个节点；不成环是 null */
  cycleAt: number | null;
}

export interface GridSpec {
  kind: "grid";
  rows: string[][];
  /** 高亮的格子，"行,列" */
  marks: Set<string>;
}

export type DiagramSpec = TreeSpec | ListSpec | GridSpec;

export type DiagramParse = { spec: DiagramSpec } | { error: string };

/** 太大的图画出来也看不清，先拦住 */
export const MAX_TREE_NODES = 255;
export const MAX_LIST_NODES = 100;
export const MAX_GRID_SIDE = 40;
/** 节点上的字最多显示几个，多了用省略号 */
const MAX_LABEL = 12;

// region 读写法

type Scalar = string | number | boolean | null;

const isScalar = (value: unknown): value is Scalar =>
  value === null || ["string", "number", "boolean"].includes(typeof value);

const toLabel = (value: Scalar): string => {
  const text = String(value);
  return text.length > MAX_LABEL ? `${text.slice(0, MAX_LABEL - 1)}…` : text;
};

/** 文字里第一个完整的 [...]（跳过字符串里的括号）；没有返回 null */
export const firstArrayText = (text: string): string | null => {
  const start = text.indexOf("[");
  if (start < 0) return null;
  let depth = 0;
  let quote = "";
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\") i += 1;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "[") depth += 1;
    else if (ch === "]") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
};

/** 读一个数组：先按 JSON，不行再认 Python 的写法（单引号、None、True、False） */
export const readArray = (text: string): unknown[] | null => {
  const tryParse = (source: string) => {
    try {
      const value: unknown = JSON.parse(source);
      return Array.isArray(value) ? value : null;
    } catch {
      return null;
    }
  };
  return (
    tryParse(text) ??
    tryParse(
      text
        .replace(/'/g, '"')
        .replace(/\bNone\b/g, "null")
        .replace(/\bTrue\b/g, "true")
        .replace(/\bFalse\b/g, "false")
    )
  );
};

/**
 * 找 `名字 = 值`（也认 `名字: 值`，可以和数组写在同一行，比如力扣的 `head = [3,2,0,-4], pos = 1`）。
 * read 从值的开头读出值，返回值的文字；剩下的文字去掉这一段
 */
const takeSetting = (
  text: string,
  name: string,
  read: (from: string) => string | null
): { found: boolean; value: string | null; rest: string } => {
  const match = new RegExp(`(?:^|[^\\w])${name}\\s*[=:：]\\s*`, "i").exec(text);
  if (!match) return { found: false, value: null, rest: text };
  const valueStart = match.index + match[0].length;
  const value = read(text.slice(valueStart));
  const end = valueStart + (value?.length ?? 0);
  return {
    found: true,
    value,
    rest: text.slice(0, match.index) + " " + text.slice(end),
  };
};

const readInteger = (from: string) => /^-?\d+/.exec(from)?.[0] ?? null;

const readLeadingArray = (from: string) =>
  from.startsWith("[") ? firstArrayText(from) : null;

export const parseTree = (text: string): DiagramParse => {
  const source = firstArrayText(text);
  const values = source ? readArray(source) : null;
  if (!values || !values.every(isScalar)) {
    return { error: "要一个层序数组，比如 [3,9,20,null,null,15,7]" };
  }
  if (values.length === 0 || values[0] === null) {
    return { error: "树是空的" };
  }
  const count = values.filter((value) => value !== null).length;
  if (count > MAX_TREE_NODES) {
    return { error: `节点太多了，最多 ${MAX_TREE_NODES} 个` };
  }
  return {
    spec: {
      kind: "tree",
      values: values.map((value) => (value === null ? null : toLabel(value))),
    },
  };
};

export const parseList = (text: string): DiagramParse => {
  const pos = takeSetting(text, "pos", readInteger);
  if (pos.found && pos.value === null) return { error: "pos 要写一个整数" };
  const source = firstArrayText(pos.rest);
  const values = source ? readArray(source) : null;
  if (!values || !values.every((value) => isScalar(value) && value !== null)) {
    return { error: "要一个数组，比如 [3,2,0,-4]" };
  }
  if (values.length === 0) return { error: "链表是空的" };
  if (values.length > MAX_LIST_NODES) {
    return { error: `节点太多了，最多 ${MAX_LIST_NODES} 个` };
  }
  let cycleAt: number | null = null;
  if (pos.value !== null) {
    const index = Number(pos.value);
    if (index >= values.length) {
      return { error: `pos 最大是 ${values.length - 1}` };
    }
    cycleAt = index >= 0 ? index : null;
  }
  return {
    spec: {
      kind: "list",
      values: (values as Scalar[]).map(toLabel),
      cycleAt,
    },
  };
};

const readMarks = (source: string | null): [number, number][] | null => {
  const value = source ? readArray(source) : null;
  const pairs = value?.every(
    (pair) =>
      Array.isArray(pair) &&
      pair.length === 2 &&
      pair.every((n) => Number.isInteger(n) && n >= 0)
  );
  return pairs ? (value as [number, number][]) : null;
};

export const parseGrid = (text: string): DiagramParse => {
  const mark = takeSetting(text, "mark", readLeadingArray);
  const marks = mark.found ? readMarks(mark.value) : [];
  if (!marks) return { error: "mark 要写成 [[行,列], ...]" };
  const rest = mark.rest;
  let rows: Scalar[][];
  if (rest.includes("[")) {
    const source = firstArrayText(rest);
    const value = source ? readArray(source) : null;
    if (
      !value ||
      !value.every((row) => Array.isArray(row) && row.every(isScalar))
    ) {
      return { error: "要一个二维数组，比如 [[1,0],[0,1]]" };
    }
    rows = value as Scalar[][];
  } else {
    rows = rest
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(/[\s,]+/));
  }
  if (!rows.length || rows.every((row) => !row.length)) {
    return { error: "网格是空的" };
  }
  const width = Math.max(...rows.map((row) => row.length));
  if (rows.length > MAX_GRID_SIDE || width > MAX_GRID_SIDE) {
    return {
      error: `网格太大了，最多 ${MAX_GRID_SIDE} 行、${MAX_GRID_SIDE} 列`,
    };
  }
  return {
    spec: {
      kind: "grid",
      rows: rows.map((row) => row.map(toLabel)),
      marks: new Set(marks.map(([r, c]) => `${r},${c}`)),
    },
  };
};

export const parseDiagram = (kind: DiagramKind, text: string): DiagramParse =>
  ({ tree: parseTree, list: parseList, grid: parseGrid }[kind](text));

// endregion

// region 排位置

/** 等宽字 13px 一个字母约 7.8px，汉字约 13px；只用来定节点多宽，差一点没关系 */
export const labelWidth = (label: string): number =>
  Array.from(label).reduce(
    (sum, ch) => sum + ((ch.codePointAt(0) ?? 0) > 0x2e80 ? 13 : 7.8),
    0
  );

const NODE_HEIGHT = 32;
/** 三个字符以内（比如 -10、100）画圆，再长画成两头圆的长条 */
const NODE_MIN_WIDTH = NODE_HEIGHT;
const CIRCLE_LABEL = 24;
/** 同一层相邻两个节点之间至少隔多远 */
const NODE_GAP = 12;
const LEVEL_GAP = 52;
/** 只有一个孩子时，孩子往那一边偏多少 */
const SINGLE_CHILD_OFFSET = 26;
const PAD = 4;

export const nodeWidth = (label: string) => {
  const width = labelWidth(label);
  return width <= CIRCLE_LABEL ? NODE_MIN_WIDTH : Math.ceil(width + 18);
};

export interface PlacedNode {
  label: string;
  x: number;
  y: number;
  width: number;
  parent: number | null;
}

interface TreeNode {
  label: string;
  left: TreeNode | null;
  right: TreeNode | null;
}

/** 按力扣的规则从层序数组建树：每个非空节点依次认领后面两个位置作左右孩子 */
export const buildTree = (values: (string | null)[]): TreeNode | null => {
  if (!values.length || values[0] === null) return null;
  const root: TreeNode = { label: values[0], left: null, right: null };
  const queue: TreeNode[] = [root];
  let index = 1;
  while (queue.length && index < values.length) {
    const node = queue.shift() as TreeNode;
    for (const side of ["left", "right"] as const) {
      if (index >= values.length) break;
      const value = values[index];
      index += 1;
      if (value !== null) {
        const child: TreeNode = { label: value, left: null, right: null };
        node[side] = child;
        queue.push(child);
      }
    }
  }
  return root;
};

interface Shape {
  /** 每一层最左、最右的边（相对这棵子树的根） */
  left: number[];
  right: number[];
  /** 子树里的节点：相对根的 x、第几层、在 nodes 里的序号 */
  members: { node: TreeNode; dx: number; depth: number }[];
}

const shift = (shape: Shape, dx: number): Shape => ({
  left: shape.left.map((v) => v + dx),
  right: shape.right.map((v) => v + dx),
  members: shape.members.map((m) => ({ ...m, dx: m.dx + dx, depth: m.depth })),
});

/** 两棵子树并排时，右边那棵至少要往右挪多少（按每一层的轮廓算） */
const separation = (a: Shape, b: Shape): number => {
  let need = 0;
  const depth = Math.min(a.right.length, b.left.length);
  for (let d = 0; d < depth; d += 1) {
    need = Math.max(need, a.right[d] - b.left[d] + NODE_GAP);
  }
  return need;
};

/** 简化的 Reingold–Tilford：子树各自排好，再按轮廓尽量靠拢，父节点放在两个孩子正中 */
const shapeOf = (node: TreeNode): Shape => {
  const half = nodeWidth(node.label) / 2;
  const self: Shape = {
    left: [-half],
    right: [half],
    members: [{ node, dx: 0, depth: 0 }],
  };
  const children: Shape[] = [];
  if (node.left && node.right) {
    const left = shapeOf(node.left);
    const right = shapeOf(node.right);
    const gap = Math.max(separation(left, right), NODE_MIN_WIDTH);
    children.push(shift(left, -gap / 2), shift(right, gap / 2));
  } else if (node.left || node.right) {
    const child = shapeOf((node.left ?? node.right) as TreeNode);
    children.push(
      shift(child, node.left ? -SINGLE_CHILD_OFFSET : SINGLE_CHILD_OFFSET)
    );
  }
  for (const child of children) {
    child.left.forEach((v, d) => {
      self.left[d + 1] = Math.min(self.left[d + 1] ?? Infinity, v);
    });
    child.right.forEach((v, d) => {
      self.right[d + 1] = Math.max(self.right[d + 1] ?? -Infinity, v);
    });
    self.members.push(
      ...child.members.map((m) => ({ ...m, depth: m.depth + 1 }))
    );
  }
  return self;
};

export interface TreeLayout {
  nodes: PlacedNode[];
  width: number;
  height: number;
}

export const layoutTree = (values: (string | null)[]): TreeLayout => {
  const root = buildTree(values);
  if (!root) return { nodes: [], width: 0, height: 0 };
  const shape = shapeOf(root);
  const minX = Math.min(...shape.left);
  const maxX = Math.max(...shape.right);
  const indexOf = new Map<TreeNode, number>();
  shape.members.forEach((m, i) => indexOf.set(m.node, i));
  const parentOf = new Map<TreeNode, TreeNode>();
  shape.members.forEach(({ node }) => {
    if (node.left) parentOf.set(node.left, node);
    if (node.right) parentOf.set(node.right, node);
  });
  const nodes = shape.members.map(({ node, dx, depth }) => {
    const parent = parentOf.get(node);
    return {
      label: node.label,
      x: dx - minX + PAD,
      y: depth * LEVEL_GAP + NODE_HEIGHT / 2 + PAD,
      width: nodeWidth(node.label),
      parent: parent ? (indexOf.get(parent) as number) : null,
    };
  });
  const depth = Math.max(...shape.members.map((m) => m.depth));
  return {
    nodes,
    width: Math.ceil(maxX - minX + PAD * 2),
    height: depth * LEVEL_GAP + NODE_HEIGHT + PAD * 2,
  };
};

// endregion

// region 生成 hast（SVG）

export interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
  position?: {
    start: { line: number; column?: number; offset?: number };
    end: { line: number; column?: number; offset?: number };
  };
  data?: Record<string, unknown>;
}

export const el = (
  tagName: string,
  properties: Record<string, unknown> = {},
  children: HastNode[] = []
): HastNode => ({ type: "element", tagName, properties, children });

export const text = (value: string): HastNode => ({ type: "text", value });

const round = (n: number) => Math.round(n * 10) / 10;

/** 节点：窄的画圆，字多的画成两头圆的长条 */
const nodeShape = (x: number, y: number, width: number, className: string) =>
  width <= NODE_MIN_WIDTH
    ? el("circle", {
        cx: round(x),
        cy: round(y),
        r: NODE_HEIGHT / 2,
        className,
      })
    : el("rect", {
        x: round(x - width / 2),
        y: round(y - NODE_HEIGHT / 2),
        width: round(width),
        height: NODE_HEIGHT,
        rx: NODE_HEIGHT / 2,
        className,
      });

const label = (x: number, y: number, value: string, className = "md-dg-text") =>
  el("text", { x: round(x), y: round(y), className }, [text(value)]);

/** 箭头尖：顶点在 (x, y)，朝 direction 指 */
const arrowHead = (x: number, y: number, direction: "right" | "up") => {
  const d =
    direction === "right"
      ? `M${round(x)} ${round(y)}l-7 -4v8z`
      : `M${round(x)} ${round(y)}l-4 7h8z`;
  return el("path", { d, className: "md-dg-arrow" });
};

export interface DiagramSvg {
  svg: HastNode;
  width: number;
  height: number;
}

const svgOf = (
  width: number,
  height: number,
  ariaLabel: string,
  children: HastNode[]
): DiagramSvg => ({
  width,
  height,
  svg: el(
    "svg",
    {
      viewBox: `0 0 ${width} ${height}`,
      width,
      height,
      role: "img",
      ariaLabel,
      className: ["md-dg-svg"],
    },
    children
  ),
});

const drawTree = (spec: TreeSpec): DiagramSvg => {
  const layout = layoutTree(spec.values);
  const edges = layout.nodes
    .filter((node) => node.parent !== null)
    .map((node) => {
      const parent = layout.nodes[node.parent as number];
      return el("line", {
        x1: round(parent.x),
        y1: round(parent.y),
        x2: round(node.x),
        y2: round(node.y),
        className: "md-dg-edge",
      });
    });
  const nodes = layout.nodes.flatMap((node) => [
    nodeShape(node.x, node.y, node.width, "md-dg-node"),
    label(node.x, node.y, node.label),
  ]);
  return svgOf(layout.width, layout.height, "二叉树", [...edges, ...nodes]);
};

const LIST_GAP = 34;
const LOOP_DROP = 22;

const drawList = (spec: ListSpec): DiagramSvg => {
  const widths = spec.values.map((value) => Math.max(36, nodeWidth(value)));
  const centers: number[] = [];
  let cursor = PAD;
  widths.forEach((width) => {
    centers.push(cursor + width / 2);
    cursor += width + LIST_GAP;
  });
  const width = Math.ceil(cursor - LIST_GAP + PAD);
  const y = PAD + NODE_HEIGHT / 2;
  const bottom = PAD + NODE_HEIGHT;
  const children: HastNode[] = [];
  spec.values.forEach((value, i) => {
    children.push(
      el("rect", {
        x: round(centers[i] - widths[i] / 2),
        y: PAD,
        width: widths[i],
        height: NODE_HEIGHT,
        rx: 8,
        className: "md-dg-node",
      }),
      label(centers[i], y, value)
    );
    if (i < spec.values.length - 1) {
      const from = centers[i] + widths[i] / 2 + 4;
      const to = centers[i + 1] - widths[i + 1] / 2 - 4;
      children.push(
        el("line", {
          x1: round(from),
          y1: y,
          x2: round(to - 6),
          y2: y,
          className: "md-dg-edge",
        }),
        arrowHead(to, y, "right")
      );
    }
  });
  let height = NODE_HEIGHT + PAD * 2;
  if (spec.cycleAt !== null) {
    const last = centers[centers.length - 1];
    const target = centers[spec.cycleAt];
    // 从最后一个节点底下绕回去，箭头朝上指进目标节点
    const start = spec.cycleAt === spec.values.length - 1 ? last + 8 : last;
    const end = spec.cycleAt === spec.values.length - 1 ? last - 8 : target;
    const low = bottom + LOOP_DROP;
    children.push(
      el("path", {
        d: `M${round(start)} ${bottom + 3}V${low}H${round(end)}V${bottom + 10}`,
        className: "md-dg-edge",
      }),
      arrowHead(end, bottom + 3, "up")
    );
    height += LOOP_DROP + 4;
  }
  return svgOf(width, height, "链表", children);
};

const drawGrid = (spec: GridSpec): DiagramSvg => {
  const columns = Math.max(...spec.rows.map((row) => row.length));
  const widest = Math.max(
    0,
    ...spec.rows.flatMap((row) => row.map((value) => labelWidth(value)))
  );
  const cell = Math.max(32, Math.ceil(widest + 14));
  const children: HastNode[] = [];
  spec.rows.forEach((row, r) => {
    for (let c = 0; c < columns; c += 1) {
      const marked = spec.marks.has(`${r},${c}`);
      const x = PAD + c * cell;
      const y = PAD + r * cell;
      children.push(
        el("rect", {
          x,
          y,
          width: cell,
          height: cell,
          className: marked ? "md-dg-cell is-marked" : "md-dg-cell",
        })
      );
      if (c < row.length) {
        children.push(
          label(
            x + cell / 2,
            y + cell / 2,
            row[c],
            marked ? "md-dg-text is-marked" : "md-dg-text"
          )
        );
      }
    }
  });
  return svgOf(
    columns * cell + PAD * 2,
    spec.rows.length * cell + PAD * 2,
    "网格",
    children
  );
};

export const drawDiagram = (spec: DiagramSpec): DiagramSvg => {
  if (spec.kind === "tree") return drawTree(spec);
  if (spec.kind === "list") return drawList(spec);
  return drawGrid(spec);
};

// endregion
