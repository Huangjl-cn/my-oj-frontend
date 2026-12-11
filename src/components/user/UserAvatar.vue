<template>
  <component
    :is="zoomable ? 'button' : 'span'"
    class="user-avatar-image"
    :style="{ '--avatar-size': `${size}px` }"
    :type="zoomable ? 'button' : undefined"
    :role="zoomable ? undefined : 'img'"
    :aria-label="
      zoomable ? `查看${name || '用户'}的头像` : `${name || '用户'}的头像`
    "
    @click="zoom"
  >
    <img
      v-if="avatarSrc"
      ref="image"
      :src="avatarSrc"
      alt=""
      decoding="async"
      @error="showDefault"
    />
    <span v-else class="avatar-loading" aria-hidden="true"></span>
  </component>
</template>

<script setup lang="ts">
import { defineProps, ref, watch, withDefaults } from "vue";

import {
  DEFAULT_USER_AVATAR,
  isUploadedAvatar,
  resolveUserAvatar,
} from "@/constants/userAvatars";

const props = withDefaults(
  defineProps<{
    avatar?: string;
    name?: string;
    size?: number;
    /** 点了看大图（主页、个人中心） */
    zoomable?: boolean;
  }>(),
  {
    avatar: "",
    name: "用户",
    size: 40,
    zoomable: false,
  }
);

const avatarSrc = ref("");
let avatarRequest = 0;

watch(
  () => props.avatar,
  async (avatar) => {
    const request = ++avatarRequest;
    avatarSrc.value = "";
    try {
      const source = await resolveUserAvatar(avatar);
      if (request === avatarRequest) avatarSrc.value = source;
    } catch {
      if (request === avatarRequest) avatarSrc.value = "";
    }
  },
  { immediate: true }
);

// 看大图：自己传的头像是 512 见方（以前传的是 256），内置头像是矢量图
const ZOOM_SIZE = 320;
const image = ref<HTMLImageElement | null>(null);

const zoom = async () => {
  const media = image.value;
  if (!props.zoomable || !media?.naturalWidth) return;
  const { openLightbox } = await import("@/components/editor/markdownLightbox");
  openLightbox(
    [
      {
        media,
        caption: "",
        size: { width: ZOOM_SIZE, height: ZOOM_SIZE },
        round: true,
      },
    ],
    0
  );
};

// 自己传的头像打不开了（比如被管理员删了）：显示默认头像
const showDefault = async () => {
  if (!isUploadedAvatar(avatarSrc.value)) return;
  const request = ++avatarRequest;
  try {
    const source = await resolveUserAvatar(DEFAULT_USER_AVATAR);
    if (request === avatarRequest) avatarSrc.value = source;
  } catch {
    // 默认头像也画不出来时留着裂图
  }
};
</script>

<style scoped>
.user-avatar-image {
  width: var(--avatar-size);
  height: var(--avatar-size);
  display: inline-grid;
  place-items: center;
  flex: 0 0 var(--avatar-size);
  overflow: hidden;
  color: var(--ink);
  background: var(--surface-card);
  border: 1px solid var(--hairline);
  border-radius: 50%;
  font-size: calc(var(--avatar-size) * 0.38);
  font-weight: 600;
}

button.user-avatar-image {
  padding: 0;
  cursor: zoom-in;
}

button.user-avatar-image:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.user-avatar-image img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.avatar-loading {
  width: 36%;
  height: 36%;
  background: var(--hairline);
  border-radius: 2px;
  animation: avatar-loading-pulse 900ms ease-in-out infinite alternate;
}

@keyframes avatar-loading-pulse {
  to {
    opacity: 0.35;
  }
}

@media (prefers-reduced-motion: reduce) {
  .avatar-loading {
    animation: none;
  }
}
</style>
