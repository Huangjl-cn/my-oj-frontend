<template>
  <svg
    v-if="sticker"
    :class="['sticker-image', `tone-${sticker.tone}`]"
    viewBox="0 0 120 120"
    :width="size"
    :height="size"
    role="img"
    :aria-label="label"
  >
    <g :transform="`rotate(${tilt} 60 60)`">
      <template v-if="sticker.shape === 'round'">
        <circle class="fill" cx="60" cy="60" r="48" />
        <circle class="ring" cx="60" cy="60" r="48" stroke-width="4" />
        <circle class="ring" cx="60" cy="60" r="41" stroke-width="1.5" />
        <text class="star" x="60" y="31" text-anchor="middle">★</text>
      </template>
      <template v-else>
        <rect class="fill" x="8" y="24" width="104" height="72" rx="10" />
        <rect
          class="ring"
          x="8"
          y="24"
          width="104"
          height="72"
          rx="10"
          stroke-width="4"
        />
        <rect
          class="ring"
          x="15"
          y="31"
          width="90"
          height="58"
          rx="6"
          stroke-width="1.5"
        />
      </template>
      <text
        class="main"
        x="60"
        :y="sticker.sub ? 64 : 71"
        text-anchor="middle"
        :font-size="mainSize"
      >
        {{ sticker.text }}
      </text>
      <text
        v-if="sticker.sub"
        class="sub"
        x="60"
        y="81"
        text-anchor="middle"
        :font-size="subSize"
      >
        {{ sticker.sub }}
      </text>
    </g>
  </svg>
  <span v-else class="sticker-missing">[表情]</span>
</template>

<script setup lang="ts">
import { computed, defineProps } from "vue";

import { stickerOf } from "@/services/stickers";

/** 一个 OJ 表情：方章或圆章，字和颜色来自 services/stickers.ts */
const props = defineProps({
  name: { type: String, required: true },
  size: { type: Number, default: 112 },
});

const sticker = computed(() => stickerOf(props.name));
const label = computed(() =>
  sticker.value
    ? `${sticker.value.text}${sticker.value.sub ? ` ${sticker.value.sub}` : ""}`
    : "表情"
);

/** 方章歪一点，圆章正一点，看着像盖上去的 */
const tilt = computed(() => (sticker.value?.shape === "round" ? -6 : -8));

/** 字多就小一点：中文一个字按两个西文字母算 */
const width = (text: string) =>
  Array.from(text).reduce(
    (sum, char) => sum + (/[一-鿿]/.test(char) ? 2 : 1.15),
    0
  );

const mainSize = computed(() => {
  const value = width(sticker.value?.text ?? "");
  if (value <= 2.4) return 40;
  if (value <= 4) return 32;
  if (value <= 6) return 25;
  return 20;
});

const subSize = computed(() =>
  width(sticker.value?.sub ?? "") > 9 ? 8.5 : 10
);
</script>

<style scoped>
.sticker-image {
  display: block;
  overflow: visible;
  color: var(--tone);
  user-select: none;
}

.fill {
  fill: color-mix(in srgb, var(--tone) 9%, var(--panel));
}

.ring {
  fill: none;
  stroke: currentColor;
}

.main,
.sub,
.star {
  fill: currentColor;
  font-family: var(--font-sans);
}

.main {
  font-weight: 800;
  letter-spacing: 0.02em;
}

.sub {
  font-weight: 600;
  letter-spacing: 0.04em;
  opacity: 0.85;
}

.star {
  font-size: 11px;
}

.tone-green {
  --tone: var(--success);
}
.tone-red {
  --tone: var(--danger);
}
.tone-amber {
  --tone: var(--warning);
}
.tone-violet {
  --tone: var(--tint-violet);
}
.tone-orange {
  --tone: var(--tint-orange);
}
.tone-gray {
  --tone: var(--muted);
}
.tone-gold {
  --tone: var(--favorite);
}
.tone-indigo {
  --tone: var(--tint-indigo);
}
.tone-pink {
  --tone: var(--tint-pink);
}
.tone-teal {
  --tone: var(--tint-teal);
}
.tone-blue {
  --tone: var(--info);
}
.tone-rose {
  --tone: var(--tint-rose);
}

.sticker-missing {
  color: var(--muted);
}
</style>
