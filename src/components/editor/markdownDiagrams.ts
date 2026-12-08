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
 *     ```graph
 *     [[1,2],[2,3],[3,1,5]]    ← 力扣的边列表，第三个数是边上的权值
 *     directed                 ← 有向图（边带箭头），不写就是无向图
 *     n = 5                    ← 一共几个点：没连边的孤立点也画出来；有 0 就从 0 编号，出现 n 就从 1 编号
 *     ```
 *
 * 这里只有纯函数：读写法、排位置、生成 hast（ByteMD 净化 HTML 之后再插进去，所以可以直接放 SVG）。
 * 颜色、字体都在 markdownFigures.css 的类名上，画出来的图不写死颜色
 */

import { layoutGraph } from "@/components/editor/graphLayout";

export type DiagramKind = "tree" | "list" | "grid" | "graph";

export const DIAGRAM_KINDS: readonly DiagramKind[] = [
  "tree",
  "list",
  "grid",
  "graph",
];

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

export interface GraphEdge {
  /** 点的序号（nodes 里的位置） */
  from: number;
  to: number;
  weight: string | null;
}

export interface GraphSpec {
  kind: "graph";
  /** 点上的字，按编号排好 */
  nodes: string[];
  edges: GraphEdge[];
  directed: boolean;
}

export type DiagramSpec = TreeSpec | ListSpec | GridSpec | GraphSpec;

export type DiagramParse = { spec: DiagramSpec } | { error: string };

/** 太大的图画出来也看不清，先拦住 */
export const MAX_TREE_NODES = 255;
export const MAX_LIST_NODES = 100;
export const MAX_GRID_SIDE = 40;
export const MAX_GRAPH_NODES = 50;
export const MAX_GRAPH_EDGES = 200;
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

const DIRECTED_LINE = /^[ \t]*(?:directed|有向图?)[ \t]*$/im;

const isWhole = (value: unknown) =>
  (typeof value === "number" && Number.isInteger(value)) ||
  (typeof value === "string" && /^-?\d+$/.test(value.trim()));

export const parseGraph = (text: string): DiagramParse => {
  const directed = DIRECTED_LINE.test(text);
  const count = takeSetting(text.replace(DIRECTED_LINE, " "), "n", readInteger);
  if (count.found && count.value === null) return { error: "n 要写一个整数" };
  const source = firstArrayText(count.rest);
  // 只写了 n：n 个孤立点
  const value = source ? readArray(source) : count.found ? [] : null;
  if (!value) return { error: "要一个边列表，比如 [[1,2],[2,3]]" };
  const pairs = value as unknown[][];
  const wellFormed = pairs.every(
    (edge) =>
      Array.isArray(edge) &&
      (edge.length === 2 || edge.length === 3) &&
      edge.every(isScalar) &&
      edge[0] !== null &&
      edge[1] !== null
  );
  if (!wellFormed) return { error: "要一个边列表，比如 [[1,2],[2,3]]" };
  if (pairs.length > MAX_GRAPH_EDGES) {
    return { error: `边太多了，最多 ${MAX_GRAPH_EDGES} 条` };
  }

  const ends = pairs.flatMap((edge) => [edge[0], edge[1]] as Scalar[]);
  let nodes: string[];
  if (count.value !== null) {
    const n = Number(count.value);
    if (n < 0) return { error: "n 不能是负数" };
    if (n > MAX_GRAPH_NODES) {
      return { error: `点太多了，最多 ${MAX_GRAPH_NODES} 个` };
    }
    if (!ends.every(isWhole)) return { error: "写了 n，点就要用整数编号" };
    const numbers = ends.map(Number);
    // 有 0 就从 0 编号；没有 0、又出现了 n，就是从 1 编号
    const base = !numbers.includes(0) && numbers.includes(n) ? 1 : 0;
    const outside = numbers.find((v) => v < base || v > base + n - 1);
    if (outside !== undefined) {
      return { error: `点的编号要在 ${base} 到 ${base + n - 1} 之间` };
    }
    nodes = Array.from({ length: n }, (_, i) => String(base + i));
  } else {
    const labels = Array.from(new Set(ends.map((v) => toLabel(v))));
    // 都是整数就按大小排，否则按出现的先后
    nodes = ends.every(isWhole)
      ? labels.sort((a, b) => Number(a) - Number(b))
      : labels;
  }
  if (nodes.length === 0) return { error: "图是空的" };
  if (nodes.length > MAX_GRAPH_NODES) {
    return { error: `点太多了，最多 ${MAX_GRAPH_NODES} 个` };
  }
  const indexOf = new Map(nodes.map((label, i) => [label, i]));
  const key = (v: Scalar) =>
    count.value !== null ? String(Number(v)) : toLabel(v);
  return {
    spec: {
      kind: "graph",
      nodes,
      edges: pairs.map((edge) => ({
        from: indexOf.get(key(edge[0] as Scalar)) as number,
        to: indexOf.get(key(edge[1] as Scalar)) as number,
        weight:
          edge.length === 3 && edge[2] !== null
            ? toLabel(edge[2] as Scalar)
            : null,
      })),
      directed,
    },
  };
};

export const parseDiagram = (kind: DiagramKind, text: string): DiagramParse =>
  ({
    tree: parseTree,
    list: parseList,
    grid: parseGrid,
    graph: parseGraph,
  }[kind](text));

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

interface Point {
  x: number;
  y: number;
}

const add = (a: Point, b: Point, k = 1): Point => ({
  x: a.x + b.x * k,
  y: a.y + b.y * k,
});
const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const unit = (v: Point): Point => {
  const length = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / length, y: v.y / length };
};

/** 从点的中心朝 toward 方向走到点的边上（圆，或两头圆的长条按矩形算，差一点没关系） */
const borderPoint = (center: Point, width: number, toward: Point): Point => {
  const d = unit(minus(toward, center));
  const halfW = width / 2;
  const halfH = NODE_HEIGHT / 2;
  if (width <= NODE_MIN_WIDTH) return add(center, d, halfH);
  const t = Math.min(
    Math.abs(d.x) > 1e-9 ? halfW / Math.abs(d.x) : Infinity,
    Math.abs(d.y) > 1e-9 ? halfH / Math.abs(d.y) : Infinity
  );
  return add(center, d, t);
};

const ARROW_LENGTH = 8;
const ARROW_HALF = 4.5;
/** 同一对点之间有几条边时，每条往旁边弯多少 */
const PARALLEL_BEND = 26;
const WEIGHT_HEIGHT = 16;
const WEIGHT_FONT = 12 / 13;

/** 箭头尖在 tip，沿 direction 指进去 */
const arrowAt = (tip: Point, direction: Point) => {
  const d = unit(direction);
  const base = add(tip, d, -ARROW_LENGTH);
  const n = { x: -d.y, y: d.x };
  const a = add(base, n, ARROW_HALF);
  const b = add(base, n, -ARROW_HALF);
  return `M${round(tip.x)} ${round(tip.y)}L${round(a.x)} ${round(
    a.y
  )}L${round(b.x)} ${round(b.y)}z`;
};

const drawGraph = (spec: GraphSpec): DiagramSvg => {
  const widths = spec.nodes.map(nodeWidth);
  const centers = layoutGraph(
    widths,
    spec.edges.map((edge) => [edge.from, edge.to])
  );
  const r = NODE_HEIGHT / 2;

  // 同一对点之间的边（不分方向）各弯向一边，免得叠在一起
  const groups = new Map<string, number[]>();
  spec.edges.forEach((edge, i) => {
    if (edge.from === edge.to) return;
    const key = [edge.from, edge.to].sort((a, b) => a - b).join(",");
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const bendOf = new Map<number, number>();
  groups.forEach((members) =>
    members.forEach((edgeIndex, i) =>
      bendOf.set(edgeIndex, (i - (members.length - 1) / 2) * PARALLEL_BEND)
    )
  );

  interface Weight {
    at: Point;
    label: string;
  }
  const paths: { d: string; arrow: string | null }[] = [];
  const weights: Weight[] = [];
  const extent: Point[] = centers.flatMap((c, i) => [
    { x: c.x - widths[i] / 2, y: c.y - r },
    { x: c.x + widths[i] / 2, y: c.y + r },
  ]);
  spec.edges.forEach((edge, i) => {
    const from = centers[edge.from];
    const to = centers[edge.to];
    if (edge.from === edge.to) {
      // 自己连自己：在点的上方绕一个小圈
      const s = add(from, { x: -0.5, y: -0.87 }, r);
      const e = add(from, { x: 0.5, y: -0.87 }, r);
      const c1 = add(s, { x: -16, y: -30 });
      const c2 = add(e, { x: 16, y: -30 });
      const end = spec.directed
        ? add(e, unit(minus(c2, e)), ARROW_LENGTH)
        : e;
      paths.push({
        d: `M${round(s.x)} ${round(s.y)}C${round(c1.x)} ${round(
          c1.y
        )} ${round(c2.x)} ${round(c2.y)} ${round(end.x)} ${round(end.y)}`,
        arrow: spec.directed ? arrowAt(e, minus(e, c2)) : null,
      });
      extent.push({ x: from.x - 24, y: from.y - r - 30 });
      if (edge.weight !== null) {
        weights.push({ at: { x: from.x, y: from.y - r - 30 }, label: edge.weight });
      }
      return;
    }
    // 弯的方向按编号小的点到大的点算，两个方向的边才会分到两边
    const low = centers[Math.min(edge.from, edge.to)];
    const high = centers[Math.max(edge.from, edge.to)];
    const along = unit(minus(high, low));
    const normal = { x: -along.y, y: along.x };
    const bend = bendOf.get(i) ?? 0;
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const control = add(middle, normal, bend * 2);
    const start = borderPoint(from, widths[edge.from], bend ? control : to);
    const tip = borderPoint(to, widths[edge.to], bend ? control : from);
    const inward = minus(tip, bend ? control : start);
    const end = spec.directed ? add(tip, unit(inward), -ARROW_LENGTH) : tip;
    paths.push({
      d: bend
        ? `M${round(start.x)} ${round(start.y)}Q${round(control.x)} ${round(
            control.y
          )} ${round(end.x)} ${round(end.y)}`
        : `M${round(start.x)} ${round(start.y)}L${round(end.x)} ${round(
            end.y
          )}`,
      arrow: spec.directed ? arrowAt(tip, inward) : null,
    });
    if (bend) extent.push(add(middle, normal, bend));
    if (edge.weight !== null) {
      // 曲线的中点 = 起点、控制点、终点按 1:2:1 加权
      const at = bend
        ? {
            x: (start.x + 2 * control.x + tip.x) / 4,
            y: (start.y + 2 * control.y + tip.y) / 4,
          }
        : { x: (start.x + tip.x) / 2, y: (start.y + tip.y) / 2 };
      weights.push({ at, label: edge.weight });
    }
  });

  const weightWidth = (label: string) =>
    Math.ceil(labelWidth(label) * WEIGHT_FONT) + 8;
  weights.forEach(({ at, label }) => {
    extent.push(
      { x: at.x - weightWidth(label) / 2, y: at.y - WEIGHT_HEIGHT / 2 },
      { x: at.x + weightWidth(label) / 2, y: at.y + WEIGHT_HEIGHT / 2 }
    );
  });

  // 整张图平移到 (PAD, PAD) 开始
  const minX = Math.min(...extent.map((p) => p.x));
  const minY = Math.min(...extent.map((p) => p.y));
  const maxX = Math.max(...extent.map((p) => p.x));
  const maxY = Math.max(...extent.map((p) => p.y));
  const dx = PAD + 1 - minX;
  const dy = PAD + 1 - minY;
  const children: HastNode[] = [
    el(
      "g",
      { transform: `translate(${round(dx)} ${round(dy)})` },
      [
        ...paths.flatMap((path) => [
          el("path", { d: path.d, className: "md-dg-edge" }),
          ...(path.arrow
            ? [el("path", { d: path.arrow, className: "md-dg-arrow" })]
            : []),
        ]),
        ...weights.flatMap(({ at, label: value }) => [
          el("rect", {
            x: round(at.x - weightWidth(value) / 2),
            y: round(at.y - WEIGHT_HEIGHT / 2),
            width: weightWidth(value),
            height: WEIGHT_HEIGHT,
            rx: 4,
            className: "md-dg-weight-bg",
          }),
          label(at.x, at.y, value, "md-dg-text md-dg-weight"),
        ]),
        ...centers.flatMap((c, i) => [
          nodeShape(c.x, c.y, widths[i], "md-dg-node"),
          label(c.x, c.y, spec.nodes[i]),
        ]),
      ]
    ),
  ];
  return svgOf(
    Math.ceil(maxX - minX + (PAD + 1) * 2),
    Math.ceil(maxY - minY + (PAD + 1) * 2),
    spec.directed ? "有向图" : "图",
    children
  );
};

export const drawDiagram = (spec: DiagramSpec): DiagramSvg => {
  if (spec.kind === "tree") return drawTree(spec);
  if (spec.kind === "list") return drawList(spec);
  if (spec.kind === "graph") return drawGraph(spec);
  return drawGrid(spec);
};

// endregion
