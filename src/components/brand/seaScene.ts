/**
 * 介绍页、登录页、注册页背后的那片海：夜里有月亮和星星，白天有太阳和鸟，鸭鸭浮在倒影里。
 *
 * 画法：每 scale 个 CSS 像素算一个点。先算每个点的亮度（0 最暗、1 最亮），再映射到 tokens.css
 * 的两种颜色之间，由浏览器平滑放大；颗粒由 SeaScene.vue 叠在上面。
 * 海是一张随时间起伏的高度图，每一列从镜头往远处推进，前面的浪挡住后面的；
 * 水面按菲涅尔反射天空，朝着海平线的一面被天光照亮，越远越融进海平线上的那层光。
 */

export type RGB = [number, number, number];

export type ScenePalette = {
  /** 亮度 0 对应的颜色 */
  lo: RGB;
  /** 亮度 1 对应的颜色 */
  hi: RGB;
  /** 天空顶上的颜色（落在 lo 和 hi 之间） */
  skyTop: RGB;
  /** 线条（流星、鸟）的颜色 */
  line: string;
};

/** 鸭鸭在屏幕上占的地方（CSS 像素），给悬停区域用 */
export type DuckBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export const parseHexColor = (value: string, fallback: RGB): RGB => {
  const hex = value.trim().replace(/^#/, "");
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((c) => c + c)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return fallback;
  const v = parseInt(full, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};

/**
 * 海的颜色全部来自 tokens.css：深色 = --bg 到 --ink，天空顶上 --fill；浅色 = --ink 到 --panel，天空顶上 --line。
 * 介绍页的海（SeaScene.vue）和分享海报共用
 */
export const readScenePalette = (dark: boolean): ScenePalette => {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: RGB) =>
    parseHexColor(style.getPropertyValue(name), fallback);
  const ink = style.getPropertyValue("--ink").trim();
  return dark
    ? {
        lo: token("--bg", [9, 9, 11]),
        hi: token("--ink", [237, 237, 239]),
        skyTop: token("--fill", [28, 28, 31]),
        line: ink || "#ededef",
      }
    : {
        lo: token("--ink", [24, 24, 27]),
        hi: token("--panel", [255, 255, 255]),
        skyTop: token("--line", [233, 233, 235]),
        line: ink || "#18181b",
      };
};

export const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** 每个点代表几个 CSS 像素：至少 2；屏幕很宽时放大，横向最多算 1000 个点 */
export const sceneScale = (cssWidth: number) => Math.max(2, cssWidth / 1000);

/** 亮度 0..1 → 颜色，分 1024 级；按 ImageData 的字节顺序（RGBA，小端）打包 */
export const buildLuminanceLut = (lo: RGB, hi: RGB) => {
  const lut = new Uint32Array(1024);
  for (let i = 0; i < 1024; i++) {
    const k = i / 1023;
    const [r, g, b] = lo.map((c, j) => Math.round(c + (hi[j] - c) * k));
    lut[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return lut;
};

/** 月亮 / 太阳：在右上方；最外一圈光晕的底边要在文案顶边（textTop，单位是点）上方，矮屏时往上挪 */
export const celestialPosition = (W: number, H: number, textTop = 0) => {
  const r = Math.max(8, Math.round(H * 0.045));
  const limit = (textTop || H * 0.34) - 8 - 2.1 * r;
  return { x: W * 0.745, y: Math.max(2.3 * r, Math.min(H * 0.22, limit)), r };
};

// ===== 海 =====

/** 海平线在屏幕高度的 62% 处；页面上的文字按这个位置排（见 WelcomeView） */
export const HORIZON = 0.62;
/** 镜头离平均海面的高度 */
export const CAM = 1;
/** 雾：越远越融进海平线上的那层光 */
export const FOGZ = 140;

// exp(sin) 让浪尖窄、浪谷宽，像涌浪而不是正弦波
export const WAVES = [
  { a: 0.25, len: 9.5, dir: 0.22, sp: 1.0, p: 0.0 },
  { a: 0.17, len: 6.1, dir: -0.47, sp: 1.1, p: 1.7 },
  { a: 0.1, len: 3.7, dir: 0.62, sp: 1.25, p: 4.1 },
  { a: 0.055, len: 2.2, dir: -0.25, sp: 1.4, p: 2.3 },
  { a: 0.03, len: 1.3, dir: 0.9, sp: 1.6, p: 0.9 },
].map((q) => {
  const k = (2 * Math.PI) / q.len;
  return {
    ...q,
    kx: k * Math.sin(q.dir),
    kz: k * Math.cos(q.dir),
    w: q.sp * 0.55 * Math.sqrt(4.9 * k),
  };
});
export const NW = WAVES.length;
const KX = Float32Array.from(WAVES, (q) => q.kx);
const KZ = Float32Array.from(WAVES, (q) => q.kz);
export const AMAX = 0.85 * WAVES.reduce((sum, q) => sum + q.a, 0);

// 查表：exp(sin φ - 1) 和它对 φ 的导数，免得每个点都算三角函数
const TN = 4096;
const TMASK = TN - 1;
const TSCALE = TN / (2 * Math.PI);
const TE = new Float32Array(TN);
const TD = new Float32Array(TN);
for (let k = 0; k < TN; k++) {
  const e = Math.exp(Math.sin(k / TSCALE) - 1);
  TE[k] = e;
  TD[k] = Math.cos(k / TSCALE) * e;
}

/** 海面着色：A 底色；B 背光面（朝海平线、被天光照到）比迎着镜头那面亮多少；C 浪尖提亮 */
export const SHADE = {
  dark: [0.05, 0.2, 0.12],
  light: [0.58, 0.27, 0.1],
} as const;

// ===== 鸭鸭：逆光的剪影 =====
// 鸭鸭自己的坐标：朝左（看着文案），身长约 28 个单位；v = 0 是吃水线，往上为负

const inTriangle = (
  u: number,
  v: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
) => {
  const s1 = (u - bx) * (ay - by) - (ax - bx) * (v - by);
  const s2 = (u - cx) * (by - cy) - (bx - cx) * (v - cy);
  const s3 = (u - ax) * (cy - ay) - (cx - ax) * (v - ay);
  return !((s1 < 0 || s2 < 0 || s3 < 0) && (s1 > 0 || s2 > 0 || s3 > 0));
};

/** 头顶两根毛：两条二次曲线上取点 */
const TUFT: [number, number][] = [];
for (const [p0, p1, p2] of [
  [
    [-6.8, -15],
    [-8.5, -16.4],
    [-7.3, -18.3],
  ],
  [
    [-5.6, -15.1],
    [-5.4, -17.1],
    [-3.9, -17.8],
  ],
]) {
  for (let i = 0; i <= 8; i++) {
    const s = i / 8;
    const a = (1 - s) * (1 - s);
    const b = 2 * s * (1 - s);
    const c = s * s;
    TUFT.push([
      a * p0[0] + b * p1[0] + c * p2[0],
      a * p0[1] + b * p1[1] + c * p2[1],
    ]);
  }
}

export const inDuck = (u: number, v: number) => {
  if (v < -14.6) {
    for (const [x, y] of TUFT)
      if ((u - x) ** 2 + (v - y) ** 2 <= 0.22) return true;
    return false;
  }
  const bu = (u - 1) / 10.5;
  const bv = (v + 1.2) / 5.8; // 身子
  if (bu * bu + bv * bv <= 1) return true;
  const nu = (u + 5) / 4.4;
  const nv = (v + 6.2) / 4; // 脖子
  if (nu * nu + nv * nv <= 1) return true;
  if ((u + 6.2) ** 2 + (v + 10.4) ** 2 <= 26) return true; // 头
  if (u < -9) {
    const qu = (u + 11.6) / 3;
    const qv = (v + 9.6) / 1.6; // 扁嘴
    if (qu * qu + qv * qv <= 1) return true;
  }
  return inTriangle(u, v, 7.5, -4.2, 13.2, -9, 11.6, -2); // 翘起来的尾巴
};

const SUB = [-0.375, -0.125, 0.125, 0.375];
/** 鸭鸭在海平线到底边之间的位置 */
const DUCK_DEPTH = 0.32;

/** 各道浪此刻的相位（w·t + p），对 2π 取余，免得时间长了精度不够 */
export const wavePhases = (t: number, out: Float32Array) => {
  for (let i = 0; i < NW; i++) {
    out[i] = (WAVES[i].w * t + WAVES[i].p) % (2 * Math.PI);
  }
  return out;
};

/** 镜头前某一点（x 左右，z 远近）的浪高，所有浪都算（鸭鸭用） */
export const waveHeightAt = (x: number, z: number, phases: Float32Array) => {
  let h = 0;
  for (let i = 0; i < NW; i++) {
    const q = WAVES[i];
    h +=
      q.a *
      1.6 *
      (Math.exp(Math.sin(q.kx * x + q.kz * z + phases[i]) - 1) - 0.466);
  }
  return h;
};

/** 画鸭鸭要的这一帧的情况；单位都是画布上的点 */
export type DuckFrame = {
  W: number;
  H: number;
  F: number;
  hy: number;
  seaH: number;
  scale: number;
  cssHeight: number;
  dark: boolean;
  t: number;
  phases: Float32Array;
};

/**
 * 鸭鸭：逆光的剪影，身子暗、朝上的边被身后的光勾出亮边，下半截在水里，水下有晃动的倒影。
 * 每个要涂的点调一次 paint(下标, 亮度, 盖住多少)，由调用方决定怎么叠上去。返回鸭鸭的位置（CSS 像素）。
 */
export const paintDuck = (
  f: DuckFrame,
  paint: (index: number, lum: number, alpha: number) => void
): DuckBox => {
  const { W, H, F, hy, dark, scale, t, phases } = f;
  const k = Math.min(62, Math.max(34, (f.cssHeight * 0.115) / scale)) / 28;
  const z = (CAM * F) / (f.seaH * DUCK_DEPTH);
  const cx = W * 0.745;
  const surf = (col: number) =>
    hy + ((CAM - waveHeightAt(((col - W / 2) / F) * z, z, phases)) * F) / z;
  const back = surf(cx + 8 * k);
  const front = surf(cx - 8 * k);
  const mid = surf(cx);
  const yf = (back + front + 2 * mid) / 4; // 吃水线：身子底下几处浪高的平均
  const tilt = Math.max(-0.2, Math.min(0.2, Math.atan2(back - front, 16 * k)));
  const cs = Math.cos(tilt);
  const sn = Math.sin(tilt);

  // 剪影在每个点上的覆盖比例（4x4 超采样，边缘平滑）
  const x0 = Math.floor(cx - 16 * k);
  const x1 = Math.ceil(cx + 15 * k);
  const y0 = Math.floor(yf - 20 * k);
  const yA = Math.ceil(yf + 5 * k);
  const y1 = Math.min(H, Math.ceil(yf + 14 * k));
  const gw = x1 - x0;
  const gh = yA - y0;
  const cov = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      let hits = 0;
      for (const oy of SUB) {
        for (const ox of SUB) {
          const dx = x0 + gx + 0.5 + ox - cx;
          const dy = y0 + gy + 0.5 + oy - yf;
          if (inDuck((dx * cs + dy * sn) / k, (-dx * sn + dy * cs) / k)) hits++;
        }
      }
      cov[gy * gw + gx] = hits / 16;
    }
  }
  const at = (gx: number, gy: number) =>
    gx < 0 || gy < 0 || gx >= gw || gy >= gh ? 0 : cov[gy * gw + gx];

  const [body, rimL, refl] = dark ? [0.06, 0.55, 0.03] : [0.4, 0.95, 0.34];
  for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
    const sy = surf(x);
    const gx = x - x0;
    for (let y = Math.max(0, y0); y < y1; y++) {
      const i = y * W + x;
      const gy = y - y0;
      const above = Math.min(1, Math.max(0, sy - y)); // 这一点在水面以上的比例
      if (above > 0 && y < yA) {
        const c = at(gx, gy) * above;
        if (c > 0) {
          const rim = Math.max(
            0,
            1 -
              0.45 * at(gx, gy - 1) -
              0.35 * at(gx, gy - 2) -
              0.2 * at(gx, gy - 3)
          );
          paint(i, body + (rimL - body) * rim, c);
        }
      }
      if (above < 1) {
        const d = y - sy;
        const ry = Math.round(sy - d - 1);
        const rx = Math.round(x + Math.sin(d * 0.9 + t * 3.2) * 0.9);
        const c =
          at(rx - x0, ry - y0) * (1 - above) * 0.5 * Math.exp(-d / (5 * k));
        if (c > 0) paint(i, refl, c);
      }
    }
  }

  // 眼睛：一个小亮点
  const eu = -7.9;
  const ev = -11.2;
  const er = Math.max(0.75, 0.5 * k);
  const ex = cx + k * (eu * cs - ev * sn);
  const ey = yf + k * (eu * sn + ev * cs);
  const eyeL = dark ? 0.7 : 0.95;
  for (let y = Math.floor(ey - er - 1); y <= Math.ceil(ey + er + 1); y++) {
    for (let x = Math.floor(ex - er - 1); x <= Math.ceil(ex + er + 1); x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const a = smooth(
        er + 0.6,
        er - 0.6,
        Math.hypot(x + 0.5 - ex, y + 0.5 - ey)
      );
      if (a > 0) paint(y * W + x, eyeL, a);
    }
  }

  return {
    left: (cx - 16 * k) * scale,
    top: (yf - 19 * k) * scale,
    width: 31 * k * scale,
    height: 22 * k * scale,
  };
};

type Star = {
  x: number;
  y: number;
  bright: number;
  big: boolean;
  phase: number;
  speed: number;
  steady: boolean;
};

export class SeaRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private scale = 2;
  private cssHeight = 0;
  private W = 0;
  private H = 0;
  private img: ImageData | null = null;
  private buf32 = new Uint32Array(0);
  private lum = new Float32Array(0);
  private stars: Star[] = [];
  private lut = buildLuminanceLut([9, 9, 11], [237, 237, 239]);
  private sky = 0.08;
  private line = "#ededef";
  private dark = true;
  private textTop = 0;
  // 海：每一步的深度、各道浪的振幅（太远太小的浪淡掉）、雾
  private hy = 0;
  private F = 0;
  private seaH = 0;
  private zs = new Float32Array(0);
  private wts = new Float32Array(0);
  private fogs = new Float32Array(0);
  private readonly wt = new Float32Array(NW);

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("canvas 2d not available");
    this.ctx = ctx;
  }

  setPalette(palette: ScenePalette, dark: boolean) {
    this.lut = buildLuminanceLut(palette.lo, palette.hi);
    const { lo, hi, skyTop } = palette;
    this.sky = hi[0] === lo[0] ? 0 : (skyTop[0] - lo[0]) / (hi[0] - lo[0]);
    this.line = palette.line;
    this.dark = dark;
  }

  /** 文案顶边（CSS 像素）；月亮 / 太阳要在它上方 */
  setTextTop(cssTop: number) {
    this.textTop = cssTop / this.scale;
  }

  resize(cssWidth: number, cssHeight: number) {
    this.scale = sceneScale(cssWidth);
    this.cssHeight = cssHeight;
    this.W = Math.max(1, Math.ceil(cssWidth / this.scale));
    this.H = Math.max(1, Math.ceil(cssHeight / this.scale));
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.canvas.style.width = `${this.W * this.scale}px`;
    this.canvas.style.height = `${this.H * this.scale}px`;
    this.img = this.ctx.createImageData(this.W, this.H);
    this.buf32 = new Uint32Array(this.img.data.buffer);
    this.lum = new Float32Array(this.W * this.H);
    this.makeStars();
    this.setupSea();
  }

  /** 画一帧；返回鸭鸭的位置（CSS 像素） */
  render(timeSeconds: number): DuckBox {
    const { W, H, lum, dark } = this;
    if (!this.img) return { left: 0, top: 0, width: 0, height: 0 };
    wavePhases(timeSeconds, this.wt);
    const m = celestialPosition(W, H, this.textTop);

    for (let y = 0; y < this.hy; y++) {
      lum.fill(this.skyLum((this.hy - y) / this.F), y * W, (y + 1) * W);
    }
    if (dark) {
      this.drawMoon(m);
      this.drawStars(m, timeSeconds);
    } else {
      this.drawSun(m);
    }
    this.drawSea(m);
    const duck = this.drawDuck(timeSeconds);

    const n = W * H;
    const lut = this.lut;
    const buf32 = this.buf32;
    for (let i = 0; i < n; i++) {
      const v = lum[i];
      buf32[i] = lut[v <= 0 ? 0 : v >= 1 ? 1023 : (v * 1023) | 0];
    }
    this.ctx.putImageData(this.img, 0, 0);
    if (dark) this.drawShootingStar(timeSeconds);
    else this.drawBirds(timeSeconds);
    return duck;
  }

  // ===== 天空 =====

  /** 天空：顶上是 skyTop，海平线上一层光（深色是灰白的光，浅色是更白的光） */
  private skyLum(e: number) {
    return this.dark
      ? this.sky + 0.24 * Math.exp(-e / 0.07)
      : this.sky + (1 - this.sky) * Math.exp(-e / 0.05);
  }

  private seaHaze() {
    return this.dark ? this.sky + 0.2 : 0.9;
  }

  private makeStars() {
    // 固定种子：每次都在同样的位置
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.stars = [];
    const count = Math.round(this.W * this.H * 0.0007);
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.floor(rand() * this.W),
        y: Math.floor(rand() * this.H * 0.58),
        bright: 0.35 + rand() * 0.5,
        big: rand() < 0.04,
        phase: rand() * Math.PI * 2,
        speed: 0.5 + rand() * 2,
        steady: rand() < 0.6,
      });
    }
  }

  /** 月亮：一侧稍暗，边缘柔和，外面一圈晕 */
  private drawMoon(m: { x: number; y: number; r: number }) {
    const { W, lum } = this;
    const box = Math.ceil(m.r * 4);
    const y1 = Math.min(this.hy, m.y + box);
    const x1 = Math.min(W, m.x + box);
    for (let y = Math.max(0, Math.floor(m.y - box)); y < y1; y++) {
      for (let x = Math.max(0, Math.floor(m.x - box)); x < x1; x++) {
        const dx = x - m.x;
        const dy = y - m.y;
        const dist = Math.hypot(dx, dy);
        const i = y * W + x;
        const disc = smooth(m.r + 0.8, m.r - 0.8, dist);
        const face = 0.82 + 0.18 * smooth(-m.r, m.r, dx * 0.6 + dy * 0.8);
        const glow = 0.2 * Math.exp(-Math.max(0, dist - m.r) / (m.r * 0.9));
        lum[i] = lum[i] + glow + (face - lum[i] - glow) * disc;
      }
    }
  }

  private drawStars(m: { x: number; y: number; r: number }, t: number) {
    const { W, lum } = this;
    const limit = W * this.hy;
    for (const s of this.stars) {
      if (s.y >= this.hy - 4) continue;
      const dx = s.x - m.x;
      const dy = s.y - m.y;
      if (dx * dx + dy * dy < (m.r * 2.4) ** 2) continue;
      if (!s.steady && Math.sin(t * s.speed + s.phase) < -0.3) continue;
      const i = s.y * W + s.x;
      lum[i] = Math.max(lum[i], s.bright);
      if (s.big && Math.sin(t * s.speed * 0.7 + s.phase) > 0) {
        for (const j of [i - 1, i + 1, i - W, i + W]) {
          if (j >= 0 && j < limit) lum[j] = Math.max(lum[j], s.bright * 0.55);
        }
      }
    }
  }

  /** 太阳：一团发白的光，边缘柔和，外面一圈很淡的晕 */
  private drawSun(m: { x: number; y: number; r: number }) {
    const { W, lum } = this;
    const r = m.r * 0.8;
    const box = Math.ceil(r * 8);
    const y1 = Math.min(this.hy, m.y + box);
    const x1 = Math.min(W, m.x + box);
    for (let y = Math.max(0, Math.floor(m.y - box)); y < y1; y++) {
      for (let x = Math.max(0, Math.floor(m.x - box)); x < x1; x++) {
        const dist = Math.hypot(x - m.x, y - m.y);
        const i = y * W + x;
        const disc = smooth(r + 1, r - 1, dist);
        const glow =
          0.055 * Math.exp(-Math.max(0, dist - r) / (r * 1.1)) +
          0.045 * Math.exp(-dist / (r * 4.5));
        const v = Math.min(1, lum[i] + glow);
        lum[i] = v + (1 - v) * disc;
      }
    }
  }

  /** 流星：每 11 秒划过一次 */
  private drawShootingStar(t: number) {
    const { ctx, W, H } = this;
    const k = (t % 11) / 1.1;
    if (k >= 1) return;
    const x1 = W * (0.16 + 0.14 * k);
    const y1 = H * (0.07 + 0.09 * k);
    const gradient = ctx.createLinearGradient(x1, y1, x1 - 22, y1 - 14);
    gradient.addColorStop(0, this.line);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.strokeStyle = gradient;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.lineWidth = 0.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - 22, y1 - 14);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** 白天：几只远处的鸟 */
  private drawBirds(t: number) {
    const { ctx, W, H } = this;
    ctx.strokeStyle = this.line;
    ctx.lineWidth = 0.75;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i++) {
      const bx = ((t * (3.2 + i * 0.9) + i * 90 + W * 0.12) % (W + 60)) - 30;
      const by = H * (0.13 + i * 0.05) + Math.sin(t * 0.8 + i) * 2;
      const flap = Math.sin(t * 5 + i * 2) * 1.6;
      const span = 3.4 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(bx - span, by - flap);
      ctx.quadraticCurveTo(
        bx - span * 0.4,
        by - flap * 0.3 - 0.6,
        bx,
        by + 0.6
      );
      ctx.quadraticCurveTo(
        bx + span * 0.4,
        by - flap * 0.3 - 0.6,
        bx + span,
        by - flap
      );
      ctx.stroke();
    }
  }

  // ===== 海 =====

  private setupSea() {
    const { H } = this;
    this.hy = Math.round(H * HORIZON);
    this.F = H * 0.95;
    this.seaH = H - this.hy;
    const steps: number[] = [];
    let z = ((CAM - AMAX) * this.F) / this.seaH;
    const zMax = 2.5 * AMAX * this.F;
    while (z < zMax) {
      steps.push(z);
      z += z * (z < 20 ? 0.012 : 0.03);
    }
    this.zs = Float32Array.from(steps);
    this.wts = new Float32Array(steps.length * NW);
    this.fogs = new Float32Array(steps.length);
    for (let s = 0; s < steps.length; s++) {
      const zz = steps[s];
      for (let i = 0; i < NW; i++) {
        // 这道浪在屏幕上一个周期占几个点；太小就淡掉，免得远处闪成一片
        const q = WAVES[i];
        const perCol = (q.kx * zz) / this.F;
        const perRow = (q.kz * zz * zz) / (this.F * CAM);
        const period = (2 * Math.PI) / Math.hypot(perCol, perRow);
        this.wts[s * NW + i] = q.a * 1.6 * smooth(3, 7, period);
      }
      this.fogs[s] = 1 - Math.exp(-((zz / FOGZ) ** 1.5));
    }
  }

  private drawSea(m: { x: number; y: number; r: number }) {
    const { W, H, F, hy, lum, dark, zs, wts, fogs, wt } = this;
    // 月亮 / 太阳的方向，用来算水面上的倒影
    let lx = (m.x - W / 2) / F;
    let ly = (hy - m.y) / F;
    let lz = 1;
    const ll = Math.hypot(lx, ly, lz);
    lx /= ll;
    ly /= ll;
    lz /= ll;
    const [A, B, C] = SHADE[dark ? "dark" : "light"];
    const haze = this.seaHaze();
    const n = zs.length;
    for (let c = 0; c < W; c++) {
      const sx = (c - W / 2) / F;
      let ybuf = H;
      let prev = -1;
      let pendA = 0;
      let pendL = 0;
      for (let s = 0; s < n; s++) {
        const z = zs[s];
        const x = sx * z;
        const wo = s * NW;
        let h = 0;
        let hx = 0;
        let hz = 0;
        for (let i = 0; i < NW; i++) {
          const amp = wts[wo + i];
          if (amp === 0) continue;
          const k = (((KX[i] * x + KZ[i] * z + wt[i]) * TSCALE) | 0) & TMASK;
          const d = amp * TD[k];
          h += amp * (TE[k] - 0.466);
          hx += d * KX[i];
          hz += d * KZ[i];
        }
        const ysf = hy + ((CAM - h) * F) / z;
        const yi = Math.max(hy + 1, Math.ceil(ysf));
        if (yi >= ybuf) continue; // 被前面的浪挡住了
        let vx = -x;
        let vy = CAM - h;
        let vz = -z;
        const vl = Math.sqrt(vx * vx + vy * vy + vz * vz);
        vx /= vl;
        vy /= vl;
        vz /= vl;
        let nx = -hx;
        let ny = 1;
        let nz = -hz;
        const nl = Math.sqrt(nx * nx + 1 + nz * nz);
        nx /= nl;
        ny /= nl;
        nz /= nl;
        const ndv = Math.max(0, nx * vx + ny * vy + nz * vz);
        const rx = 2 * ndv * nx - vx;
        const ry = 2 * ndv * ny - vy;
        const rz = 2 * ndv * nz - vz;
        const o = 1 - ndv;
        const o2 = o * o;
        const fresnel = 0.02 + 0.98 * o2 * o2 * o;
        const rl = Math.max(0, rx * lx + ry * ly + rz * lz);
        // 倒影：远处（掠射）亮，近处弱，免得镜头前亮成几团
        const glint =
          rl < 0.85
            ? 0
            : (0.3 + 0.7 * fresnel) *
              (dark
                ? 1.1 * rl ** 500 + 0.12 * rl ** 24
                : 0.8 * rl ** 300 + 0.14 * rl ** 20);
        const lit = smooth(-0.25, 0.35, nz); // 0：迎着镜头；1：背着镜头、朝着海平线
        const crest = smooth(0.2, 0.75, h / AMAX);
        const body = A + B * lit + C * crest;
        let L = body + (this.skyLum(Math.max(0, ry)) - body) * fresnel + glint;
        L += (haze - L) * fogs[s];
        const from = prev < 0 ? L : prev;
        const span = ybuf - yi;
        for (let y = ybuf - 1, j = 1; y >= yi; y--, j++) {
          lum[y * W + c] = from + ((L - from) * j) / span;
        }
        // 抗锯齿：前一道浪的轮廓只盖住了这一行的一部分，按比例混进去
        if (pendA > 0) {
          const i = (ybuf - 1) * W + c;
          lum[i] += (pendL - lum[i]) * pendA;
        }
        pendA = yi - ysf;
        pendL = L;
        prev = L;
        ybuf = yi;
        if (ybuf <= hy + 1) break;
      }
      for (let y = hy; y < ybuf; y++) lum[y * W + c] = haze;
      if (pendA > 0 && ybuf - 1 >= hy) {
        const i = (ybuf - 1) * W + c;
        lum[i] += (pendL - lum[i]) * pendA;
      }
    }
  }

  // ===== 鸭鸭 =====

  private drawDuck(t: number): DuckBox {
    const { lum } = this;
    return paintDuck(
      {
        W: this.W,
        H: this.H,
        F: this.F,
        hy: this.hy,
        seaH: this.seaH,
        scale: this.scale,
        cssHeight: this.cssHeight,
        dark: this.dark,
        t,
        phases: this.wt,
      },
      (i, L, c) => {
        lum[i] += (L - lum[i]) * c;
      }
    );
  }
}
