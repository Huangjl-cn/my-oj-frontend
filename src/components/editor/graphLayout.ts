/**
 * 「图」（```graph）的排位置。不连通的几块各排各的，再从左到右排成几行（太宽就换行）：
 *
 * 1. 一块里的点先排成一圈，再按力导向（Fruchterman–Reingold）算固定的轮数——
 *    连着的两个点互相拉近，任意两个点互相推开，再加一点往中间的拉力；
 * 2. 按边的长度缩放：边长的中位数定成 EDGE_LENGTH，点多点少看起来一样疏密；
 * 3. 把挨得太近的点推开，保证任意两个点不重叠；
 * 4. 转到「最长的方向横着放」（正文往下读，横着比竖着省地方），编号最小的点放在左上。
 *
 * 纯函数，不用随机数：同一张图每次排出来都一样（图在页面上不会每次刷新都变样）
 */

export interface GraphPoint {
  x: number;
  y: number;
}

/** 两个连着的点理想的距离（中心到中心，像素） */
export const EDGE_LENGTH = 90;
/** 两个点的边框之间至少空多少 */
export const NODE_SPACING = 16;
/** 点有多高（和 markdownDiagrams 画的一样） */
const NODE_HEIGHT = 32;
/** 自己连自己的小圈在点上方多高 */
const LOOP_HEIGHT = 32;
/** 几块之间隔多远；一行最宽多少，再宽就换行 */
const BLOCK_GAP = 32;
const ROW_WIDTH = 480;
const ROUNDS = 300;
/** 往中间拉的力：离中心每 1 像素拉多少。越大一块越紧凑 */
const GRAVITY = 0.25;
const OVERLAP_ROUNDS = 200;

/** 两个点的中心至少隔多远：两个点各自的半宽加上间隔（长条形的点按半宽算，宁可松一点） */
const minDistance = (widths: number[], i: number, j: number) =>
  (widths[i] + widths[j]) / 2 + NODE_SPACING;

/** 连通的几块：每块是点的序号（从小到大），按块里最小的序号排 */
export const componentsOf = (
  count: number,
  edges: [number, number][]
): number[][] => {
  const parent = Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (const [a, b] of edges) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < count; i += 1) {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), i]);
  }
  return Array.from(groups.values());
};

/** 力导向：points 原地改 */
const forces = (points: GraphPoint[], links: [number, number][]) => {
  const count = points.length;
  const k = EDGE_LENGTH;
  for (let round = 0; round < ROUNDS; round += 1) {
    const moves = points.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        let dx = points[i].x - points[j].x;
        let dy = points[i].y - points[j].y;
        let distance = Math.hypot(dx, dy);
        if (distance < 0.01) {
          // 重合时按序号定一个方向推开，不用随机数
          dx = 0.01 * (j - i);
          dy = 0.01;
          distance = Math.hypot(dx, dy);
        }
        const force = (k * k) / distance;
        moves[i].x += (dx / distance) * force;
        moves[i].y += (dy / distance) * force;
        moves[j].x -= (dx / distance) * force;
        moves[j].y -= (dy / distance) * force;
      }
    }
    for (const [a, b] of links) {
      const dx = points[a].x - points[b].x;
      const dy = points[a].y - points[b].y;
      const distance = Math.max(0.01, Math.hypot(dx, dy));
      const force = (distance * distance) / k;
      moves[a].x -= (dx / distance) * force;
      moves[a].y -= (dy / distance) * force;
      moves[b].x += (dx / distance) * force;
      moves[b].y += (dy / distance) * force;
    }
    // 每一轮最多挪多远：从一条边的长度慢慢降到很小，最后定下来
    const limit = k * (1 - round / ROUNDS) + 0.5;
    points.forEach((point, i) => {
      const mx = moves[i].x - point.x * GRAVITY;
      const my = moves[i].y - point.y * GRAVITY;
      const length = Math.hypot(mx, my);
      if (length < 1e-9) return;
      const step = Math.min(length, limit);
      point.x += (mx / length) * step;
      point.y += (my / length) * step;
    });
  }
};

/** 挨得太近的两个点各往外让一半，直到都隔开 */
const separate = (points: GraphPoint[], widths: number[]) => {
  for (let round = 0; round < OVERLAP_ROUNDS; round += 1) {
    let moved = false;
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        let dx = points[j].x - points[i].x;
        let dy = points[j].y - points[i].y;
        let distance = Math.hypot(dx, dy);
        const need = minDistance(widths, i, j);
        if (distance >= need) continue;
        if (distance < 0.01) {
          dx = 1;
          dy = 0;
          distance = 1;
        }
        const push = (need - distance) / 2 + 0.01;
        points[i].x -= (dx / distance) * push;
        points[i].y -= (dy / distance) * push;
        points[j].x += (dx / distance) * push;
        points[j].y += (dy / distance) * push;
        moved = true;
      }
    }
    if (!moved) return;
  }
};

const centroid = (points: GraphPoint[]): GraphPoint => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

/** 转到最长的方向横着放（主成分），再翻成第一个点在左上 */
const orient = (points: GraphPoint[]) => {
  const c = centroid(points);
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of points) {
    sxx += (p.x - c.x) ** 2;
    syy += (p.y - c.y) ** 2;
    sxy += (p.x - c.x) * (p.y - c.y);
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  points.forEach((p) => {
    const x = p.x - c.x;
    const y = p.y - c.y;
    p.x = x * cos - y * sin;
    p.y = x * sin + y * cos;
  });
  const [first] = points;
  if (first.x > 1e-6) points.forEach((p) => (p.x = -p.x));
  if (first.y > 1e-6) points.forEach((p) => (p.y = -p.y));
};

interface Block {
  /** 块里的点（全图的序号）和相对块左上角的中心 */
  nodes: number[];
  points: GraphPoint[];
  width: number;
  height: number;
}

/** 排一块：返回相对这块左上角的位置和这块的大小（含自己连自己的小圈） */
const layoutBlock = (
  nodes: number[],
  widths: number[],
  edges: [number, number][],
  loops: Set<number>
): Block => {
  const local = new Map(nodes.map((node, i) => [node, i]));
  const blockWidths = nodes.map((node) => widths[node]);
  const seen = new Set<string>();
  const links: [number, number][] = [];
  for (const [a, b] of edges) {
    if (a === b || !local.has(a)) continue;
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push([local.get(a) as number, local.get(b) as number]);
  }

  const count = nodes.length;
  const radius = Math.max(EDGE_LENGTH, (count * EDGE_LENGTH) / (2 * Math.PI));
  // 一圈：周长按每条边的理想长度算，从正上方顺时针
  const points = nodes.map((_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
    return count === 1
      ? { x: 0, y: 0 }
      : { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });
  if (count > 1) {
    forces(points, links);
    const lengths = links
      .map(([a, b]) =>
        Math.hypot(points[a].x - points[b].x, points[a].y - points[b].y)
      )
      .sort((p, q) => p - q);
    const median = lengths[Math.floor(lengths.length / 2)];
    if (median > 0) {
      const scale = EDGE_LENGTH / median;
      points.forEach((p) => {
        p.x *= scale;
        p.y *= scale;
      });
    }
    separate(points, blockWidths);
    orient(points);
  }

  const half = NODE_HEIGHT / 2;
  const left = Math.min(...points.map((p, i) => p.x - blockWidths[i] / 2));
  const right = Math.max(...points.map((p, i) => p.x + blockWidths[i] / 2));
  const top = Math.min(
    ...points.map(
      (p, i) => p.y - half - (loops.has(nodes[i]) ? LOOP_HEIGHT : 0)
    )
  );
  const bottom = Math.max(...points.map((p) => p.y + half));
  return {
    nodes,
    points: points.map((p) => ({ x: p.x - left, y: p.y - top })),
    width: right - left,
    height: bottom - top,
  };
};

/**
 * widths 是每个点画出来多宽（圆就是直径），edges 是点的序号对（方向、重复的边不影响位置）。
 * 返回每个点的中心，整张图从 (0, 0) 开始（含自己连自己的小圈）
 */
export const layoutGraph = (
  widths: number[],
  edges: [number, number][]
): GraphPoint[] => {
  const result: GraphPoint[] = widths.map(() => ({ x: 0, y: 0 }));
  const loops = new Set(edges.filter(([a, b]) => a === b).map(([a]) => a));
  const blocks = componentsOf(widths.length, edges).map((nodes) =>
    layoutBlock(nodes, widths, edges, loops)
  );
  // 从左到右排，一行放不下就换行；同一行的块上下居中
  let row: Block[] = [];
  let x = 0;
  let y = 0;
  const flush = () => {
    const height = Math.max(...row.map((block) => block.height));
    let left = 0;
    for (const block of row) {
      const dy = y + (height - block.height) / 2;
      block.nodes.forEach((node, i) => {
        result[node] = {
          x: left + block.points[i].x,
          y: dy + block.points[i].y,
        };
      });
      left += block.width + BLOCK_GAP;
    }
    y += height + BLOCK_GAP;
    row = [];
    x = 0;
  };
  for (const block of blocks) {
    if (row.length && x + block.width > ROW_WIDTH) flush();
    row.push(block);
    x += block.width + BLOCK_GAP;
  }
  if (row.length) flush();
  return result;
};
