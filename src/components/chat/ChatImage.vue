<template>
  <div
    v-if="gone"
    class="chat-image gone"
    :style="placeholderStyle"
    role="img"
    :aria-label="gone"
  >
    <AppIcon name="image" :size="18" />
    <span>{{ gone }}</span>
  </div>
  <button
    v-else
    :class="['chat-image', { loaded, sized: box }]"
    type="button"
    :style="boxStyle"
    aria-label="查看大图"
    @click="zoom"
  >
    <img
      ref="media"
      :src="source"
      alt=""
      decoding="async"
      referrerpolicy="no-referrer"
      @load="loaded = true"
      @error="broken = true"
    />
  </button>
</template>

<script setup lang="ts">
import { computed, defineProps, PropType, ref, watch } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { ChatImage, chatImageBox } from "@/services/chat";

/**
 * 聊天里的一张图：按原图宽高先留好位置；点开看大图。过期了显示「图片已过期」，
 * 打不开（被管理员删了、撤回后）显示「图片已失效」
 */
const props = defineProps({
  image: { type: Object as PropType<ChatImage>, required: true },
  /** 本页刚发的图的本地预览，有就用它 */
  preview: { type: String, default: "" },
});

const media = ref<HTMLImageElement | null>(null);
const loaded = ref(false);
const broken = ref(false);

const source = computed(() => props.preview || props.image.url);

watch(source, () => {
  loaded.value = false;
  broken.value = false;
});

const gone = computed(() => {
  if (props.image.expired) return "图片已过期";
  if (broken.value || !source.value) return "图片已失效";
  return "";
});

const box = computed(() => chatImageBox(props.image.width, props.image.height));

const boxStyle = computed(() =>
  box.value
    ? { width: `${box.value.width}px`, height: `${box.value.height}px` }
    : {}
);

const placeholderStyle = computed(() =>
  box.value ? { width: `${Math.max(140, box.value.width)}px` } : {}
);

const zoom = async () => {
  const image = media.value;
  if (!image?.naturalWidth) return;
  const { openLightbox } = await import("@/components/editor/markdownLightbox");
  openLightbox([{ media: image, caption: "" }], 0);
};
</script>

<style scoped>
.chat-image {
  display: block;
  max-width: 260px;
  max-height: 260px;
  min-width: 48px;
  min-height: 48px;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--fill);
  cursor: zoom-in;
}

/* 不知道宽高（刚选的图）：按原图大小，最大 260 */
.chat-image img {
  display: block;
  max-width: 260px;
  max-height: 260px;
  opacity: 0;
  transition: opacity var(--motion-fast) ease;
}

/* 知道宽高：框先按比例留好，图铺满 */
.chat-image.sized img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.chat-image.loaded img {
  opacity: 1;
}

.chat-image:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.chat-image.gone {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 0;
  max-width: 260px;
  padding: 12px 14px;
  color: var(--muted);
  font-size: 13px;
  cursor: default;
}

@media (prefers-reduced-motion: reduce) {
  .chat-image img {
    transition: none;
  }
}
</style>
