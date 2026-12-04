<template>
  <div class="sea-scene">
    <!-- 下层：WebGL 画天空和海；上层：鸭鸭、流星、鸟（不支持 WebGL2 时整幅都画在上层） -->
    <canvas ref="glRef" class="sea-canvas" aria-hidden="true" />
    <canvas ref="canvasRef" class="sea-canvas" aria-hidden="true" />
    <div
      ref="grainRef"
      class="sea-grain"
      :style="{ opacity: isDark ? 0.9 : 0.55 }"
      aria-hidden="true"
    />
    <div
      ref="duckRef"
      :class="['sea-duck', { talk: talk || hovering }]"
      aria-hidden="true"
      @mouseenter="hovering = true"
      @mouseleave="hovering = false"
    >
      <div class="sea-bubble">{{ duckTip }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  defineProps,
  nextTick,
  onBeforeUnmount,
  onMounted,
  PropType,
  ref,
  watch,
} from "vue";

import {
  DuckBox,
  parseHexColor,
  RGB,
  ScenePalette,
  SeaRenderer,
} from "@/components/brand/seaScene";
import { SeaRendererGL } from "@/components/brand/seaSceneGL";
import { useTheme } from "@/composables/useTheme";

/**
 * 介绍页、登录页、注册页背后的那片海。铺满窗口、在内容下面。
 * 优先用 WebGL2 在 GPU 上画（seaSceneGL.ts），不支持时退回 CPU 画法（seaScene.ts），两者长得一样。
 * 24 帧就够；切到别的标签页时停；系统要求减少动态效果时只画一帧。
 */
const props = defineProps({
  /** 月亮 / 太阳要待在这个元素（介绍页的文案）上方 */
  avoid: { type: Object as PropType<HTMLElement | null>, default: null },
  /** 外面要求鸭鸭说话（比如鼠标移到文案里的「鸭鸭」上） */
  talk: { type: Boolean, default: false },
  duckTip: { type: String, default: "嘎！讲讲你的思路？" },
});

const FRAME_MS = 1000 / 24;
/** 减少动态效果时画的那一刻 */
const STILL_TIME = 3;

const glRef = ref<HTMLCanvasElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const grainRef = ref<HTMLElement | null>(null);
const duckRef = ref<HTMLElement | null>(null);
const hovering = ref(false);
const { isDark } = useTheme();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// 颜色全部来自 tokens.css：深色 = --bg 到 --ink，天空顶上 --fill；浅色 = --ink 到 --panel，天空顶上 --line
const readPalette = (dark: boolean): ScenePalette => {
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

// 颗粒：一张小噪声图铺满，每帧挪一点位置
let grainUrl = "";
const makeGrain = () => {
  if (grainUrl) return grainUrl;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 200;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const data = ctx.createImageData(200, 200);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = Math.random() * 34;
  }
  ctx.putImageData(data, 0, 0);
  grainUrl = canvas.toDataURL();
  return grainUrl;
};

type Renderer = Pick<
  SeaRenderer,
  "setPalette" | "setTextTop" | "resize" | "render"
>;
let renderer: Renderer | null = null;
let gpu: SeaRendererGL | null = null;

const createRenderer = (): Renderer | null => {
  if (!glRef.value || !canvasRef.value) return null;
  try {
    gpu = new SeaRendererGL(glRef.value, canvasRef.value);
    return gpu;
  } catch {
    glRef.value.style.display = "none";
  }
  try {
    return new SeaRenderer(canvasRef.value);
  } catch {
    return null; // 画不了就只剩背景色，页面照常用
  }
};
let raf = 0;
let last = 0;

const placeDuck = (box: DuckBox) => {
  const el = duckRef.value;
  if (!el) return;
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
  el.style.transform = `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(
    1
  )}px)`;
};

const draw = (seconds: number) => {
  if (!renderer) return;
  placeDuck(renderer.render(seconds));
  if (!reduceMotion.matches && grainRef.value) {
    const dx = Math.round(Math.random() * 80 - 40);
    const dy = Math.round(Math.random() * 80 - 40);
    grainRef.value.style.transform = `translate(${dx}px, ${dy}px)`;
  }
};

const loop = (now: number) => {
  raf = requestAnimationFrame(loop);
  if (now - last < FRAME_MS) return;
  last = now;
  draw(now / 1000);
};

const start = () => {
  cancelAnimationFrame(raf);
  if (document.hidden) return;
  if (reduceMotion.matches) draw(STILL_TIME);
  else raf = requestAnimationFrame(loop);
};

/** 窗口大小变了、文案位置变了：重新排布，再画 */
const layout = () => {
  if (!renderer) return;
  renderer.resize(window.innerWidth, window.innerHeight);
  renderer.setTextTop(props.avoid?.getBoundingClientRect().top ?? 0);
  if (reduceMotion.matches || document.hidden) draw(STILL_TIME);
};

let resizeFrame = 0;
const onResize = () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(layout);
};

watch(isDark, (dark) => {
  renderer?.setPalette(readPalette(dark), dark);
  if (reduceMotion.matches) draw(STILL_TIME);
});

watch(
  () => props.avoid,
  () => void nextTick(layout)
);

onMounted(() => {
  if (grainRef.value) {
    grainRef.value.style.backgroundImage = `url(${makeGrain()})`;
  }
  renderer = createRenderer();
  if (!renderer) return;
  renderer.setPalette(readPalette(isDark.value), isDark.value);
  layout();
  start();
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", start);
  reduceMotion.addEventListener("change", start);
  // 网页字体加载完，文案的位置可能变了
  void document.fonts?.ready.then(layout);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  cancelAnimationFrame(resizeFrame);
  window.removeEventListener("resize", onResize);
  document.removeEventListener("visibilitychange", start);
  reduceMotion.removeEventListener("change", start);
  gpu?.dispose();
  gpu = null;
  renderer = null;
});
</script>

<style scoped>
.sea-scene {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  background: var(--bg);
  pointer-events: none;
}

.sea-canvas {
  position: absolute;
  left: 0;
  top: 0;
}

/* 每帧挪一下位置；单独一层，挪动时只合成、不重画整个窗口 */
.sea-grain {
  position: absolute;
  inset: -80px;
  will-change: transform;
}

.sea-duck {
  position: absolute;
  left: 0;
  top: 0;
  cursor: pointer;
  pointer-events: auto;
}

.sea-bubble {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  padding: 7px 12px;
  border-radius: var(--radius-md);
  background: var(--panel);
  color: var(--ink);
  font-size: 13px;
  white-space: nowrap;
  box-shadow: var(--shadow-float);
  transform: translate(-50%, 4px);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--motion-fast) ease, transform var(--motion-fast) ease;
}

.sea-duck.talk .sea-bubble {
  opacity: 1;
  transform: translate(-50%, 0);
}

@media (prefers-reduced-motion: reduce) {
  .sea-bubble {
    transition: none;
  }
}
</style>
