/**
 * 把海报画到画布上：上面是介绍页那片海（同一个渲染器画一帧静止的），下面一块面板放内容，
 * 底部是头像、名字、日期和二维码。颜色、字体都从 tokens.css 取，跟着当前的浅色 / 深色主题。
 * 尺寸固定 1080 × 1440（3:4），手机上看、发朋友圈都合适；面板按内容的高度往下收，内容少就多露一点海。
 */
import sloganFontUrl from "@/assets/fonts/slogan-serif.woff2";
import {
  parseHexColor,
  readScenePalette,
  RGB,
  SeaRenderer,
} from "@/components/brand/seaScene";
import { grainImage } from "@/components/brand/grain";
import { resolveUserAvatar } from "@/constants/userAvatars";
import {
  difficultySegments,
  DifficultyCounts,
  Poster,
  posterCalendar,
  posterCaption,
  posterDate,
  posterKicker,
  posterLink,
  qrMatrix,
  wrapLines,
} from "@/services/poster";
import {
  formatBeatPercent,
  formatJudgeMemory,
} from "@/services/questionSubmit";
import { DIFFICULTY_LABELS, Difficulty } from "@/utils/difficulty";

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1440;

/** 标语按逗号分两段画：中文标点要半宽（同介绍页的 halt），画布做不到，自己算位置 */
const SLOGAN = ["在题海里，", "慢慢游。"] as const;
const SLOGAN_BASELINE = 262;
const SLOGAN_SIZE = 64;

const PANEL_X = 48;
const PANEL_W = 984;
const PANEL_BOTTOM = 1392;
const PANEL_R = 44;
const PAD = 64;
const INNER_X = PANEL_X + PAD;
const INNER_W = PANEL_W - PAD * 2;
const QR_SIZE = 140;
const QR_Y = PANEL_BOTTOM - 56 - 30 - QR_SIZE;
const FOOT_LINE_Y = QR_Y - 40;
/** 内容的底边：分隔线上方留 44px */
const CONTENT_BOTTOM = FOOT_LINE_Y - 44;
/** 面板压住海的下沿这么多 */
const SEA_OVERLAP = 60;
/** 面板顶边的范围 */
const PANEL_TOP_MIN = 500;
const PANEL_TOP_MAX = 700;

// 竖直方向：都从内容的顶边算
const KICKER_BASELINE = 30;
const TITLE_BASELINE = 126;
const TITLE_LINE = 78;
const META_GAP = 62;
const TITLE_SIZE = 60;
/** 大数字（128px）的基线离上一行的基线 */
const BIG_NUMBER_GAP = 150;
/** 日历格子 */
const CELL = 22;
const CELL_GAP = 5;
const CALENDAR_HEIGHT = 7 * CELL + 6 * CELL_GAP;

/** 海里的时间点：静止的一帧，浪和鸭鸭的样子固定 */
const SEA_TIME = 3;

type Colors = Record<
  | "bg"
  | "panel"
  | "fill"
  | "fillStrong"
  | "line"
  | "ink"
  | "body"
  | "muted"
  | "faint"
  | "success"
  | Difficulty,
  string
>;

type Theme = { dark: boolean; colors: Colors; sans: string; mono: string };

/** 排好的版面：面板顶边、内容顶边、题目折好的行 */
type Layout = { panelTop: number; top: number; titleLines: string[] };

const readTheme = (): Theme => {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    dark: document.documentElement.dataset.theme === "dark",
    sans: token("--font-sans", "sans-serif"),
    mono: token("--font-mono", "monospace"),
    colors: {
      bg: token("--bg", "#f3f3f4"),
      panel: token("--panel", "#ffffff"),
      fill: token("--fill", "#f4f4f5"),
      fillStrong: token("--fill-strong", "#ececee"),
      line: token("--line", "#e9e9eb"),
      ink: token("--ink", "#18181b"),
      body: token("--body", "#3f3f46"),
      muted: token("--muted", "#71717a"),
      faint: token("--faint", "#a1a1aa"),
      success: token("--success", "#16a34a"),
      easy: token("--easy", "#16a34a"),
      medium: token("--medium", "#d97706"),
      hard: token("--hard", "#dc2626"),
    },
  };
};

/** 两个颜色按比例混合（日历格子的深浅，同 SubmitCalendar 的 color-mix） */
const mix = (a: string, b: string, amount: number) => {
  const x: RGB = parseHexColor(a, [0, 0, 0]);
  const y: RGB = parseHexColor(b, [255, 255, 255]);
  const c = x.map((v, i) => Math.round(v * amount + y[i] * (1 - amount)));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
};

/** 颜色加透明度：rgb(r g b / a) */
const withAlpha = (color: string, alpha: number) => {
  const [r, g, b] = parseHexColor(color, [0, 0, 0]);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("图片加载失败"));
    image.src = src;
  });

let sloganFont: Promise<void> | null = null;

/** 标语的字体只在介绍页的样式里登记了，这里自己加载一份 */
const loadFonts = async (theme: Theme) => {
  if (!sloganFont) {
    sloganFont = (async () => {
      const face = new FontFace("MyOJ Slogan", `url(${sloganFontUrl})`);
      document.fonts.add(await face.load());
    })().catch(() => undefined);
  }
  await Promise.all([
    sloganFont,
    document.fonts.load(`700 60px ${theme.sans}`),
    document.fonts.load(`600 52px ${theme.mono}`),
  ]).catch(() => undefined);
};

const font = (weight: number, size: number, family: string) =>
  `${weight} ${size}px ${family}`;

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

// ===== 排版 =====

/** 内容有多高（从内容顶边到最后一行字的底下） */
const contentHeight = (poster: Poster, titleLines: number) => {
  const extra = TITLE_LINE * Math.max(0, titleLines - 1);
  if (poster.kind === "submission") {
    // 标题、一行小字、三个数（名字 + 数字）
    return TITLE_BASELINE + extra + META_GAP + 100 + 66 + 14;
  }
  if (poster.kind === "list") {
    // 标题、大数字、难度条和图例
    return TITLE_BASELINE + extra + BIG_NUMBER_GAP + 34 + 16 + 44 + 12;
  }
  // 大数字、难度条和图例、日历
  return 162 + 34 + 16 + 44 + 34 + CALENDAR_HEIGHT + 10;
};

const layoutPoster = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Poster
): Layout => {
  ctx.font = font(700, TITLE_SIZE, theme.sans);
  const titleLines =
    poster.kind === "stats"
      ? []
      : wrapLines(poster.title, INNER_W, (v) => ctx.measureText(v).width, 2);
  const wanted =
    CONTENT_BOTTOM - contentHeight(poster, titleLines.length) - PAD;
  const panelTop = Math.min(PANEL_TOP_MAX, Math.max(PANEL_TOP_MIN, wanted));
  return { panelTop, top: panelTop + PAD, titleLines };
};

// ===== 上半部分：海、标语 =====

const drawSea = async (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  height: number
) => {
  const sea = document.createElement("canvas");
  try {
    const renderer = new SeaRenderer(sea);
    renderer.setPalette(readScenePalette(theme.dark), theme.dark);
    renderer.resize(POSTER_WIDTH, height);
    // 标语的顶边：月亮 / 太阳要在它上方
    renderer.setTextTop(SLOGAN_BASELINE - SLOGAN_SIZE);
    renderer.render(SEA_TIME);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sea, 0, 0, POSTER_WIDTH, height);
  } catch {
    // 画不了海就只剩底色
  }
  const grain = grainImage();
  if (grain) {
    const pattern = ctx.createPattern(await loadImage(grain), "repeat");
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, POSTER_WIDTH, height);
    }
  }
  // 海的下沿淡进底色
  const fade = ctx.createLinearGradient(0, height - 140, 0, height);
  fade.addColorStop(0, withAlpha(theme.colors.bg, 0));
  fade.addColorStop(1, withAlpha(theme.colors.bg, 1));
  ctx.fillStyle = fade;
  ctx.fillRect(0, height - 140, POSTER_WIDTH, 140);
};

const drawHeading = (ctx: CanvasRenderingContext2D, theme: Theme) => {
  const sky = theme.dark ? theme.colors.fill : theme.colors.line;
  ctx.save();
  ctx.shadowColor = sky;
  ctx.shadowBlur = 18;
  ctx.fillStyle = theme.colors.ink;
  ctx.textBaseline = "alphabetic";
  ctx.font = font(600, 36, theme.sans);
  ctx.textAlign = "left";
  ctx.fillText("MyOJ", 64, 92);

  ctx.font = `400 ${SLOGAN_SIZE}px "MyOJ Slogan", "Noto Serif SC", "Songti SC", serif`;
  const [first, second] = SLOGAN;
  // 逗号、句号只占半个字：第二段往左挪半个逗号，居中时也不算句号的后半
  const half = (mark: string) => ctx.measureText(mark).width / 2;
  const firstWidth = ctx.measureText(first).width - half("，");
  const total = firstWidth + ctx.measureText(second).width - half("。");
  const x = (POSTER_WIDTH - total) / 2;
  ctx.fillText(first, x, SLOGAN_BASELINE);
  ctx.fillText(second, x + firstWidth, SLOGAN_BASELINE);
  ctx.restore();
};

// ===== 面板 =====

const drawPanel = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  top: number
) => {
  const height = PANEL_BOTTOM - top;
  ctx.save();
  ctx.shadowColor = theme.dark ? "rgb(0 0 0 / 55%)" : "rgb(24 24 27 / 14%)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = theme.colors.panel;
  roundRect(ctx, PANEL_X, top, PANEL_W, height, PANEL_R);
  ctx.fill();
  ctx.restore();
  if (theme.dark) {
    ctx.strokeStyle = theme.colors.line;
    ctx.lineWidth = 2;
    roundRect(ctx, PANEL_X + 1, top + 1, PANEL_W - 2, height - 2, PANEL_R);
    ctx.stroke();
  }
};

/** 第一行：小标题（通过的带一个勾）；右边可以放一句淡色的话 */
const drawKicker = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Poster,
  top: number,
  right?: string
) => {
  const y = top + KICKER_BASELINE;
  const done = poster.kind !== "stats";
  let x = INNER_X;
  if (done) {
    ctx.fillStyle = theme.colors.success;
    ctx.beginPath();
    ctx.arc(x + 16, y - 10, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = theme.colors.panel;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x + 8.5, y - 10);
    ctx.lineTo(x + 14, y - 4.5);
    ctx.lineTo(x + 24, y - 15.5);
    ctx.stroke();
    x += 46;
  }
  ctx.textAlign = "left";
  ctx.fillStyle = done ? theme.colors.success : theme.colors.ink;
  ctx.font = font(600, 30, theme.sans);
  ctx.fillText(posterKicker(poster), x, y);
  if (right) {
    ctx.textAlign = "right";
    ctx.fillStyle = theme.colors.muted;
    ctx.font = font(500, 26, theme.sans);
    const text = wrapLines(
      right,
      INNER_W * 0.6,
      (v) => ctx.measureText(v).width,
      1
    )[0];
    ctx.fillText(text, INNER_X + INNER_W, y);
  }
};

/** 大标题（已经折好行）；返回最后一行的基线 */
const drawTitle = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  lines: string[],
  top: number
) => {
  ctx.textAlign = "left";
  ctx.fillStyle = theme.colors.ink;
  ctx.font = font(700, TITLE_SIZE, theme.sans);
  let y = top + TITLE_BASELINE;
  lines.forEach((line, index) => {
    if (index > 0) y += TITLE_LINE;
    ctx.fillText(line, INNER_X, y);
  });
  return y;
};

/** 一行淡色的小字，几段之间用「·」隔开；某一段可以带颜色（难度） */
const drawMeta = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  y: number,
  parts: { text: string; color?: string }[]
) => {
  ctx.textAlign = "left";
  ctx.font = font(500, 28, theme.sans);
  let x = INNER_X;
  parts.forEach((part, index) => {
    if (index > 0) {
      ctx.fillStyle = theme.colors.faint;
      ctx.fillText(" · ", x, y);
      x += ctx.measureText(" · ").width;
    }
    ctx.fillStyle = part.color ?? theme.colors.muted;
    const room = INNER_X + INNER_W - x;
    if (room < 40) return;
    const text = wrapLines(
      part.text,
      room,
      (v) => ctx.measureText(v).width,
      1
    )[0];
    ctx.fillText(text, x, y);
    x += ctx.measureText(text).width;
  });
};

/** 难度条（top 是条的顶边）和下面的图例；返回图例的基线 */
const drawDifficulty = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  top: number,
  counts: DifficultyCounts
) => {
  const height = 16;
  roundRect(ctx, INNER_X, top, INNER_W, height, height / 2);
  ctx.fillStyle = theme.colors.fillStrong;
  ctx.fill();
  ctx.save();
  roundRect(ctx, INNER_X, top, INNER_W, height, height / 2);
  ctx.clip();
  for (const segment of difficultySegments(counts)) {
    ctx.fillStyle = theme.colors[segment.key];
    const from = INNER_X + segment.from * INNER_W;
    // 段与段之间留 3px 缝
    ctx.fillRect(
      from,
      top,
      Math.max(0, (segment.to - segment.from) * INNER_W - 3),
      height
    );
  }
  ctx.restore();

  const baseline = top + height + 44;
  let x = INNER_X;
  ctx.textAlign = "left";
  (["easy", "medium", "hard"] as Difficulty[]).forEach((key) => {
    ctx.fillStyle = theme.colors[key];
    ctx.beginPath();
    ctx.arc(x + 7, baseline - 9, 7, 0, Math.PI * 2);
    ctx.fill();
    x += 22;
    ctx.fillStyle = theme.colors.muted;
    ctx.font = font(500, 26, theme.sans);
    ctx.fillText(DIFFICULTY_LABELS[key], x, baseline);
    x += ctx.measureText(DIFFICULTY_LABELS[key]).width + 10;
    ctx.fillStyle = theme.colors.ink;
    ctx.font = font(600, 26, theme.mono);
    const value = String(counts[key]);
    ctx.fillText(value, x, baseline);
    x += ctx.measureText(value).width + 40;
  });
  return baseline;
};

/** 一个大数字带单位：128 题 */
const drawBigNumber = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  y: number,
  value: number,
  unit: string
) => {
  ctx.textAlign = "left";
  ctx.fillStyle = theme.colors.ink;
  ctx.font = font(700, 128, theme.mono);
  const text = String(value);
  ctx.fillText(text, INNER_X - 4, y);
  const x = INNER_X + ctx.measureText(text).width + 12;
  ctx.fillStyle = theme.colors.body;
  ctx.font = font(500, 34, theme.sans);
  ctx.fillText(unit, x, y);
};

/** 一列数字：上面淡色的名字，下面数字 */
const drawMetric = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  x: number,
  y: number,
  label: string,
  value: string,
  color = theme.colors.ink
) => {
  ctx.textAlign = "left";
  ctx.fillStyle = theme.colors.faint;
  ctx.font = font(500, 26, theme.sans);
  ctx.fillText(label, x, y);
  ctx.fillStyle = color;
  ctx.font = font(600, 50, theme.mono);
  ctx.fillText(value, x, y + 66);
};

const drawSubmission = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Extract<Poster, { kind: "submission" }>,
  layout: Layout
) => {
  drawKicker(ctx, theme, poster, layout.top);
  const titleBottom = drawTitle(ctx, theme, layout.titleLines, layout.top);
  const meta: { text: string; color?: string }[] = [];
  if (poster.difficulty) {
    meta.push({
      text: DIFFICULTY_LABELS[poster.difficulty],
      color: theme.colors[poster.difficulty],
    });
  }
  meta.push(...poster.tags.slice(0, 2).map((text) => ({ text })));
  if (poster.language) meta.push({ text: poster.language });
  const metaBaseline = titleBottom + META_GAP;
  drawMeta(ctx, theme, metaBaseline, meta);

  const metrics: [string, string, string?][] = [
    ["用时", poster.time != null ? `${poster.time} ms` : "--"],
    ["内存", formatJudgeMemory(poster.memory)],
  ];
  if (poster.beatPercent != null) {
    metrics.push([
      "超过",
      formatBeatPercent(poster.beatPercent),
      theme.colors.success,
    ]);
  }
  const column = INNER_W / 3;
  metrics.forEach(([label, value, color], index) =>
    drawMetric(
      ctx,
      theme,
      INNER_X + column * index,
      metaBaseline + 100,
      label,
      value,
      color
    )
  );
};

const LIST_KIND = { official: "官方题单", own: "我的题单" };

const drawList = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Extract<Poster, { kind: "list" }>,
  layout: Layout
) => {
  drawKicker(
    ctx,
    theme,
    poster,
    layout.top,
    poster.official ? LIST_KIND.official : LIST_KIND.own
  );
  const titleBottom = drawTitle(ctx, theme, layout.titleLines, layout.top);
  const numberBaseline = titleBottom + BIG_NUMBER_GAP;
  drawBigNumber(ctx, theme, numberBaseline, poster.count, "道题全部通过");
  drawDifficulty(ctx, theme, numberBaseline + 34, poster.difficulty);
};

const drawStats = (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Extract<Poster, { kind: "stats" }>,
  layout: Layout
) => {
  drawKicker(
    ctx,
    theme,
    poster,
    layout.top,
    poster.tags.length
      ? `擅长 ${poster.tags.slice(0, 3).join(" · ")}`
      : undefined
  );
  const numberBaseline = layout.top + 162;
  drawBigNumber(ctx, theme, numberBaseline, poster.solved, "题");
  const legend = drawDifficulty(
    ctx,
    theme,
    numberBaseline + 34,
    poster.difficulty
  );

  // 最近 26 周的做题日历，颜色深浅同学习统计页
  const weeks = posterCalendar(poster.days, poster.date);
  const top = legend + 34;
  const levels = [
    theme.colors.fillStrong,
    mix(theme.colors.ink, theme.colors.fillStrong, 0.22),
    mix(theme.colors.ink, theme.colors.fillStrong, 0.45),
    mix(theme.colors.ink, theme.colors.fillStrong, 0.7),
    theme.colors.ink,
  ];
  weeks.forEach((column, week) =>
    column.forEach((cell, weekday) => {
      if (cell.future) return;
      ctx.fillStyle = levels[cell.level];
      roundRect(
        ctx,
        INNER_X + week * (CELL + CELL_GAP),
        top + weekday * (CELL + CELL_GAP),
        CELL,
        CELL,
        5
      );
      ctx.fill();
    })
  );

  // 日历右边：活跃天数、连续天数
  const x = INNER_X + weeks.length * (CELL + CELL_GAP) + 36;
  const stat = (y: number, value: number, label: string) => {
    ctx.textAlign = "left";
    ctx.fillStyle = theme.colors.ink;
    ctx.font = font(600, 48, theme.mono);
    ctx.fillText(String(value), x, y);
    ctx.fillStyle = theme.colors.faint;
    ctx.font = font(500, 24, theme.sans);
    ctx.fillText(label, x, y + 34);
  };
  stat(top + 44, poster.activeDays, "活跃天数");
  stat(top + 136, poster.streak, "连续天数");
};

// ===== 底部：人、日期、二维码 =====

const drawAvatar = async (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Poster,
  x: number,
  y: number,
  size: number
) => {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = theme.colors.fill;
  ctx.fill();
  ctx.clip();
  try {
    const image = await loadImage(await resolveUserAvatar(poster.userAvatar));
    ctx.drawImage(image, x, y, size, size);
  } catch {
    // 头像画不出来就留一个圆
  }
  ctx.restore();
};

const drawFooter = async (
  ctx: CanvasRenderingContext2D,
  theme: Theme,
  poster: Poster
) => {
  ctx.fillStyle = theme.colors.line;
  ctx.fillRect(INNER_X, FOOT_LINE_Y, INNER_W, 2);

  const center = QR_Y + QR_SIZE / 2;
  const avatar = 84;
  await drawAvatar(ctx, theme, poster, INNER_X, center - avatar / 2, avatar);
  const textX = INNER_X + avatar + 24;
  const textRoom = INNER_W - avatar - 24 - QR_SIZE - 40;
  ctx.textAlign = "left";
  ctx.fillStyle = theme.colors.ink;
  ctx.font = font(600, 32, theme.sans);
  const name = wrapLines(
    poster.userName || "MyOJ 用户",
    textRoom,
    (v) => ctx.measureText(v).width,
    1
  )[0];
  ctx.fillText(name, textX, center - 6);
  ctx.fillStyle = theme.colors.faint;
  ctx.font = font(500, 24, theme.sans);
  ctx.fillText(`myoj.space · ${posterDate(poster.date)}`, textX, center + 34);

  // 二维码：白底黑点（深色主题也一样，扫码软件认得出）
  const qrX = INNER_X + INNER_W - QR_SIZE;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, qrX, QR_Y, QR_SIZE, QR_SIZE, 14);
  ctx.fill();
  if (theme.dark) {
    ctx.strokeStyle = theme.colors.line;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const modules = qrMatrix(posterLink(poster));
  const cell = Math.floor((QR_SIZE - 20) / modules.length);
  const offsetX = qrX + (QR_SIZE - cell * modules.length) / 2;
  const offsetY = QR_Y + (QR_SIZE - cell * modules.length) / 2;
  ctx.fillStyle = "#18181b";
  modules.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark)
        ctx.fillRect(offsetX + c * cell, offsetY + r * cell, cell, cell);
    })
  );
  ctx.textAlign = "right";
  ctx.fillStyle = theme.colors.faint;
  ctx.font = font(500, 22, theme.sans);
  ctx.fillText(posterCaption(poster), qrX + QR_SIZE, QR_Y + QR_SIZE + 34);
};

/** 画一张海报，返回 PNG */
export const drawPoster = async (poster: Poster): Promise<Blob> => {
  const theme = readTheme();
  await loadFonts(theme);
  const canvas = document.createElement("canvas");
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("浏览器画不了图");
  const layout = layoutPoster(ctx, theme, poster);
  ctx.fillStyle = theme.colors.bg;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  await drawSea(ctx, theme, layout.panelTop + SEA_OVERLAP);
  drawHeading(ctx, theme);
  drawPanel(ctx, theme, layout.panelTop);
  if (poster.kind === "submission") drawSubmission(ctx, theme, poster, layout);
  else if (poster.kind === "list") drawList(ctx, theme, poster, layout);
  else drawStats(ctx, theme, poster, layout);
  await drawFooter(ctx, theme, poster);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("图片生成失败"))),
      "image/png"
    )
  );
};
