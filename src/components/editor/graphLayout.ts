/**
 * 「图」（```graph）的排位置：先把点排成一圈，再按力导向（Fruchterman–Reingold）算固定的轮数——
 * 连着的两个点互相拉近，任意两个点互相推开，再加一点往中间的拉力，不连通的几块不会越飘越远。
 * 最后把挨得太近的点推开，保证任意两个点不重叠。
 *
 * 纯函数，不用随机数：同一张图每次排出来都一样（图在页面上不会每次刷新都变样）
 */

export interface GraphPoint {
  x: number;
  y: number;
}

/** 两个连着的点理想的距离（像素） */
export const EDGE_LENGTH = 90;
/** 两个点的边框之间至少空多少 */
export const NODE_SPACING = 16;
const ROUNDS = 300;
/** 往中间拉的力：离中心每 1 像素拉多少。越大图越紧凑 */
const GRAVITY = 0.25;
const OVERLAP_ROUNDS = 200;

/**
 * widths 是每个点画出来多宽（圆就是直径），edges 是点的序号对（方向、重复的边、自己连自己都不影响位置）。
 * 返回每个点的中心，坐标从 0 附近开始，由调用方再平移
 */
export const layoutGraph = (
  widths: number[],
  edges: [number, number][]
): GraphPoint[] => {
  const count = widths.length;
  if (count === 0) return [];
  if (count === 1) return [{ x: 0, y: 0 }];

  // 一圈：周长按每条边的理想长度算，从正上方顺时针
  const radius = Math.max(EDGE_LENGTH, (count * EDGE_LENGTH) / (2 * Math.PI));
  const points = widths.map((_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });

  const pairs = new Set<string>();
  const links: [number, number][] = [];
  for (const [a, b] of edges) {
    if (a === b) continue;
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (pairs.has(key)) continue;
    pairs.add(key);
    links.push([a, b]);
  }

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

  separate(points, widths);
  return points;
};

/** 两个点的中心至少隔多远：两个点各自的半宽加上间隔（长条形的点按半宽算，宁可松一点） */
export const minDistance = (widths: number[], i: number, j: number) =>
  (widths[i] + widths[j]) / 2 + NODE_SPACING;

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
