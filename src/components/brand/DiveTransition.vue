<template>
  <div
    v-if="target"
    :class="['dive', { through: revealing }]"
    aria-hidden="true"
  >
    <canvas ref="canvasRef" class="dive-canvas" />
    <div ref="grainRef" class="dive-grain" />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRouter } from "vue-router";

import {
  Bubble,
  bubbleRate,
  bubbleX,
  clamp01,
  DIVE,
  easeOut,
  mix,
  rgba,
  spawnBubble,
  sinkAfter,
  stepBubbles,
  waterEdge,
  waterLine,
} from "@/components/brand/dive";
import { grainImage, grainOffset } from "@/components/brand/grain";
import { parseHexColor, RGB, smooth } from "@/components/brand/seaScene";
import { endDive, useDive } from "@/composables/useDive";
import { useTheme } from "@/composables/useTheme";

/**
 * 「潜入题海」的过场，盖在所有页面上面（App.vue 里），换页时不断：镜头慢慢沉到水面下——
 * 水线从屏幕底下一路往上爬，线上还是介绍页的海和天空，线下是水下（贴着水面亮、越往下越暗，有光柱和泡泡）；
 * 爬过屏幕顶后再沉一会儿、换页，然后水下的颜色散开、泡泡淡掉，露出新页面。
 * 颜色和海一样只取 tokens（深色 --bg→--ink，浅色 --ink→--panel），上面再铺一层颗粒。
 */
const { target } = useDive();
const router = useRouter();
const { isDark } = useTheme();

const canvasRef = ref<HTMLCanvasElement | null>(null);
const grainRef = ref<HTMLElement | null>(null);
const revealing = ref(false);

let raf = 0;

/** 水下：贴着水面的颜色、深处的颜色、光和泡泡的颜色 */
type Colors = { top: RGB; bottom: RGB; light: RGB };

const readColors = (dark: boolean): Colors => {
  const style = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: RGB) =>
    parseHexColor(style.getPropertyValue(name), fallback);
  const lo = dark ? token("--bg", [9, 9, 11]) : token("--ink", [24, 24, 27]);
  const hi = dark
    ? token("--ink", [237, 237, 239])
    : token("--panel", [255, 255, 255]);
  return dark
    ? { top: mix(lo, hi, 0.3), bottom: mix(lo, hi, 0.03), light: hi }
    : { top: mix(lo, hi, 0.84), bottom: mix(lo, hi, 0.42), light: hi };
};

/** 水下的轮廓：上沿是水线，下面到屏幕底 */
const waterPath = (
  ctx: CanvasRenderingContext2D,
  line: number,
  ms: number,
  width: number,
  height: number
) => {
  ctx.beginPath();
  if (line < -30) {
    ctx.rect(0, 0, width, height);
    return;
  }
  ctx.moveTo(0, height);
  for (let x = 0; x <= width + 16; x += 16) {
    ctx.lineTo(x, waterEdge(x, line, ms, width));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
};

/**
 * 水下从上面斜照下来的几道光：开始时画一次在小画布上（边是软的、往下淡掉），每帧整张晃一点贴上去
 */
const makeRays = (light: RGB, width: number, height: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width / 2));
  canvas.height = Math.max(1, Math.round((height * 0.8) / 2));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const w = canvas.width;
  const h = canvas.height;
  const angle = Math.atan2(w * 0.1, h);
  for (let i = 0; i < 6; i++) {
    const half = w * (0.018 + 0.012 * ((i * 7) % 3));
    const glow = ctx.createLinearGradient(-half, 0, half, 0);
    glow.addColorStop(0, rgba(light, 0));
    glow.addColorStop(0.5, rgba(light, 0.1 + 0.04 * (i % 2)));
    glow.addColorStop(1, rgba(light, 0));
    ctx.save();
    ctx.translate(w * (0.06 + i * 0.17), 0);
    ctx.rotate(-angle);
    ctx.fillStyle = glow;
    ctx.fillRect(-half, 0, half * 2, h / Math.cos(angle));
    ctx.restore();
  }
  // 往下淡掉
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, "rgba(0, 0, 0, 1)");
  fade.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  return canvas;
};

const drawBubble = (
  ctx: CanvasRenderingContext2D,
  bubble: Bubble,
  ms: number,
  light: RGB,
  alpha: number
) => {
  const x = bubbleX(bubble, ms);
  const { y, r } = bubble;
  const a = bubble.alpha * bubble.shown * alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = rgba(light, 0.07 * a);
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.strokeStyle = rgba(light, 0.6 * a);
  ctx.stroke();
  if (r < 4) return;
  // 左上角一道高光
  ctx.beginPath();
  ctx.arc(x, y, r * 0.66, Math.PI * 1.08, Math.PI * 1.42);
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.strokeStyle = rgba(light, 0.85 * a);
  ctx.stroke();
};

const play = (to: string) => {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) {
    void router.push(to).finally(endDive);
    return;
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.lineCap = "round";

  const colors = readColors(isDark.value);
  const rays = makeRays(colors.light, width, height);
  const grain = grainRef.value;
  if (grain) grain.style.backgroundImage = `url(${grainImage()})`;
  const grainOpacity = isDark.value ? 0.9 : 0.55;

  // 新页面的代码先拉下来，盖满时换页就快
  const matched = router.resolve(to).matched;
  const lazy = matched[matched.length - 1]?.components?.default;
  if (typeof lazy === "function") void (lazy as () => unknown)();

  const start = performance.now();
  let last = 0;
  let pending = 0;
  let bubbles: Bubble[] = [];
  let navigated = false;
  let arrived: number | null = null;
  let grainAt = 0;

  const frame = (now: number) => {
    const ms = now - start;
    const dt = Math.min(50, ms - last);
    last = ms;

    if (!navigated && ms >= DIVE.switchAt) {
      navigated = true;
      void router
        .push(to)
        .catch(() => undefined)
        .then(() => nextTick())
        .finally(() => {
          arrived = performance.now() - start;
        });
    }
    const revealStart =
      arrived == null ? Infinity : Math.max(DIVE.revealAt, arrived + 80);
    const reveal = clamp01((ms - revealStart) / DIVE.reveal);
    revealing.value = reveal > 0;
    if (reveal >= 1) {
      endDive();
      return;
    }

    const line = waterLine(ms, height);
    pending += (bubbleRate(ms, revealStart, width * height) * dt) / 1000;
    while (pending >= 1) {
      bubbles.push(spawnBubble(width, height, line + 20));
      pending -= 1;
    }
    bubbles = stepBubbles(bubbles, dt);

    const waterAlpha = 1 - easeOut(reveal);
    const bubbleAlpha = 1 - smooth(0.05, 0.65, reveal);
    // 沉进水里的那部分占屏幕多少
    const under = clamp01((height - line) / height);
    // 水面的亮光贴着水线；到了水下以后继续往上退，屏幕上沿也暗下去
    const surface = line - sinkAfter(ms) * height * 0.6;

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    waterPath(ctx, line, ms, width, height);
    ctx.clip();
    ctx.globalAlpha = waterAlpha;
    const deep = ctx.createLinearGradient(0, surface, 0, surface + height);
    deep.addColorStop(0, rgba(colors.top));
    deep.addColorStop(1, rgba(colors.bottom));
    ctx.fillStyle = deep;
    ctx.fillRect(0, 0, width, height);
    // 从水面往下照的光
    if (rays) {
      const sway = Math.sin(ms * 0.0011) * 24;
      ctx.drawImage(rays, sway - 30, surface, width + 60, height * 0.8);
    }
    // 水面下面那层亮：从下往上看水面是亮的
    const sheen = ctx.createLinearGradient(0, surface - 20, 0, surface + 90);
    sheen.addColorStop(0, rgba(colors.light, 0.3));
    sheen.addColorStop(1, rgba(colors.light, 0));
    ctx.fillStyle = sheen;
    ctx.fillRect(0, Math.max(0, surface - 30), width, 130);
    ctx.globalAlpha = 1;
    for (const bubble of bubbles) {
      drawBubble(ctx, bubble, ms, colors.light, bubbleAlpha);
    }
    ctx.restore();

    // 水线本身：贴着镜头的那道水面，一条亮线
    if (line > -30) {
      ctx.beginPath();
      for (let x = 0; x <= width + 16; x += 16) {
        const y = waterEdge(x, line, ms, width);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(colors.light, 0.14);
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = rgba(colors.light, 0.7);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (grain) {
      grain.style.opacity = String(grainOpacity * waterAlpha * under);
      if (ms - grainAt > 42) {
        grainAt = ms;
        grain.style.transform = grainOffset();
      }
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
};

watch(target, async (to) => {
  cancelAnimationFrame(raf);
  revealing.value = false;
  if (!to) return;
  await nextTick();
  play(to);
});

onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<style scoped>
.dive {
  position: fixed;
  inset: 0;
  z-index: 4000;
  overflow: hidden;
  pointer-events: auto;
}

/* 散开时新页面已经能点了 */
.dive.through {
  pointer-events: none;
}

.dive-canvas {
  position: absolute;
  left: 0;
  top: 0;
}

.dive-grain {
  position: absolute;
  inset: -80px;
  opacity: 0;
  will-change: transform, opacity;
}
</style>
