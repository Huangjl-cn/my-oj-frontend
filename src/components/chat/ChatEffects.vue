<template>
  <div class="chat-effects" aria-hidden="true">
    <span
      v-for="particle in particles"
      :key="particle.id"
      :class="['particle', particle.kind, { piece: !particle.glyph }]"
      :style="particle.style"
      >{{ particle.glyph }}</span
    >
  </div>
</template>

<script setup lang="ts">
import { defineExpose, onBeforeUnmount, ref } from "vue";

import type { EmojiEffect } from "@/services/emoji";

/**
 * 单独发 🎉 ❤️ 🎆 时在聊天区域里播的动画（参考微信 8.0）：彩带落下、爱心飘起、烟花炸开。
 * 只用文字和小色块，不用图片；系统开了「减少动态效果」就不播
 */
type Particle = {
  id: number;
  kind: EmojiEffect;
  glyph: string;
  style: Record<string, string>;
};

const COLORS = [
  "var(--tint-rose)",
  "var(--tint-amber)",
  "var(--tint-teal)",
  "var(--tint-blue)",
  "var(--tint-violet)",
  "var(--tint-green)",
];

/** 最长的一颗：时长加延迟 */
const LONGEST_MS = 3200;

const particles = ref<Particle[]>([]);
let nextId = 0;
const timers: number[] = [];

const random = (min: number, max: number) => min + Math.random() * (max - min);
function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

const confetti = (): Particle[] =>
  Array.from({ length: 42 }, (_, index) => ({
    id: nextId++,
    kind: "confetti" as const,
    glyph: index % 6 === 0 ? "🎉" : "",
    style: {
      "--x": `${random(2, 98)}%`,
      "--drift": `${random(-60, 60)}px`,
      "--spin": `${random(-540, 540)}deg`,
      "--dur": `${random(1.8, 2.6)}s`,
      "--delay": `${random(0, 0.45)}s`,
      "--color": pick(COLORS),
      "--w": `${random(6, 10)}px`,
      "--h": `${random(10, 16)}px`,
    },
  }));

const hearts = (): Particle[] =>
  Array.from({ length: 20 }, () => ({
    id: nextId++,
    kind: "hearts" as const,
    glyph: pick(["❤️", "❤️", "💕", "💖"]),
    style: {
      "--x": `${random(6, 94)}%`,
      "--sway": `${random(-40, 40)}px`,
      "--size": `${random(20, 34)}px`,
      "--dur": `${random(1.8, 2.6)}s`,
      "--delay": `${random(0, 0.6)}s`,
    },
  }));

const fireworks = (): Particle[] =>
  Array.from({ length: 3 }).flatMap((_, burst) => {
    const x = random(20, 80);
    const y = random(18, 48);
    const delay = burst * 0.35;
    return Array.from({ length: 16 }, (_, index) => {
      const angle = (index / 16) * Math.PI * 2 + random(-0.15, 0.15);
      const distance = random(60, 110);
      return {
        id: nextId++,
        kind: "fireworks" as const,
        glyph: index % 4 === 0 ? "✨" : "",
        style: {
          "--x": `${x}%`,
          "--y": `${y}%`,
          "--dx": `${Math.cos(angle) * distance}px`,
          "--dy": `${Math.sin(angle) * distance}px`,
          "--dur": `${random(1.1, 1.5)}s`,
          "--delay": `${delay}s`,
          "--color": pick(COLORS),
        },
      };
    });
  });

const BUILDERS: Record<EmojiEffect, () => Particle[]> = {
  confetti,
  hearts,
  fireworks,
};

const play = (kind: EmojiEffect) => {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const batch = BUILDERS[kind]();
  particles.value = [...particles.value, ...batch];
  const ids = new Set(batch.map((particle) => particle.id));
  timers.push(
    window.setTimeout(() => {
      particles.value = particles.value.filter(
        (particle) => !ids.has(particle.id)
      );
    }, LONGEST_MS)
  );
};

onBeforeUnmount(() => timers.forEach((timer) => window.clearTimeout(timer)));

defineExpose({ play });
</script>

<style scoped>
.chat-effects {
  position: absolute;
  inset: 0;
  z-index: 4;
  overflow: hidden;
  pointer-events: none;
  /* 动画按这块区域的高度走（cqh） */
  container-type: size;
}

.particle {
  position: absolute;
  left: var(--x);
  line-height: 1;
  animation-duration: var(--dur);
  animation-delay: var(--delay);
  animation-timing-function: linear;
  animation-fill-mode: both;
}

/* 彩带：从上面落下，边落边转 */
.confetti {
  top: -24px;
  font-size: 22px;
  animation-name: fall;
  animation-timing-function: cubic-bezier(0.33, 0.1, 0.6, 1);
}

.confetti.piece {
  width: var(--w);
  height: var(--h);
  border-radius: 2px;
  background: var(--color);
}

@keyframes fall {
  to {
    transform: translate(var(--drift), calc(100cqh + 48px)) rotate(var(--spin));
  }
}

/* 爱心：从下面飘起来，左右晃一下 */
.hearts {
  bottom: -40px;
  font-size: var(--size);
  animation-name: rise;
  animation-timing-function: var(--ease-out);
}

@keyframes rise {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.6);
  }
  15% {
    opacity: 1;
  }
  50% {
    transform: translate(var(--sway), -50cqh) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(0, calc(-100cqh - 40px)) scale(1.1);
  }
}

/* 烟花：从一点向四周散开 */
.fireworks {
  top: var(--y);
  font-size: 16px;
  animation-name: burst;
  animation-timing-function: var(--ease-out);
}

.fireworks.piece {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color);
  box-shadow: 0 0 8px var(--color);
}

@keyframes burst {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.4);
  }
  10% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--dx), calc(var(--dy) + 24px)) scale(1);
  }
}
</style>
