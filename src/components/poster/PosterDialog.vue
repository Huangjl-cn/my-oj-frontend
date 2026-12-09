<template>
  <Teleport to="body">
    <div v-if="poster" class="poster-backdrop" @click.self="closePoster">
      <section
        class="poster-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="poster-title"
      >
        <header>
          <h2 id="poster-title">分享海报</h2>
          <button
            class="icon-btn"
            type="button"
            aria-label="关闭"
            @click="closePoster"
          >
            <AppIcon name="close" :size="18" />
          </button>
        </header>

        <div class="preview">
          <img v-if="url" :src="url" :alt="altText" />
          <p v-else-if="error" class="hint error">{{ error }}</p>
          <p v-else class="hint">
            <AppIcon name="spinner" :size="16" class="spin" />
            生成中
          </p>
        </div>

        <div class="actions">
          <button
            v-if="canCopy"
            class="btn"
            type="button"
            :disabled="!blob"
            @click="copy"
          >
            <AppIcon name="copy" :size="16" />
            复制图片
          </button>
          <button
            class="btn primary"
            type="button"
            :disabled="!blob"
            @click="download"
          >
            <AppIcon name="download" :size="16" />
            保存图片
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import { computed, onBeforeUnmount, ref, watch } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import { usePoster } from "@/composables/usePoster";
import { Poster, posterFileName, posterKicker } from "@/services/poster";

/** 分享海报：生成一张 PNG，预览、保存、复制（手机上也可以长按图片保存） */
const { poster, closePoster } = usePoster();

const blob = ref<Blob | null>(null);
const url = ref("");
const error = ref("");
let request = 0;

const canCopy =
  typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;

const altText = computed(() =>
  poster.value ? `${posterKicker(poster.value)}海报` : ""
);

const clear = () => {
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = "";
  blob.value = null;
  error.value = "";
};

const generate = async (value: Poster) => {
  const current = ++request;
  try {
    // 画海报的代码（海、二维码）用到时才加载
    const { drawPoster } = await import("@/components/poster/drawPoster");
    const result = await drawPoster(value);
    if (current !== request) return;
    blob.value = result;
    url.value = URL.createObjectURL(result);
  } catch {
    if (current === request) error.value = "海报没生成出来，稍后再试";
  }
};

watch(poster, (value) => {
  request += 1;
  clear();
  if (value) void generate(value);
});

const download = () => {
  if (!url.value || !poster.value) return;
  const link = document.createElement("a");
  link.href = url.value;
  link.download = posterFileName(poster.value);
  link.click();
};

const copy = async () => {
  if (!blob.value) return;
  try {
    await navigator.clipboard.write([
      new ClipboardItem({ "image/png": blob.value }),
    ]);
    message.success("已复制");
  } catch {
    message.error("复制失败，可以保存图片");
  }
};

const onKey = (event: KeyboardEvent) => {
  if (event.key === "Escape" && poster.value) closePoster();
};
window.addEventListener("keydown", onKey);

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  request += 1;
  clear();
});
</script>

<style scoped>
.poster-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgb(0 0 0 / 28%);
}

.poster-dialog {
  width: min(420px, 100%);
  display: grid;
  gap: 14px;
  padding: 18px 20px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

h2 {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
}

.preview {
  /* 海报是 3:4；窗口矮时按高度缩 */
  width: min(100%, calc((100vh - 200px) * 0.75));
  aspect-ratio: 3 / 4;
  justify-self: center;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--fill);
}

.preview img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
}

.hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--faint);
  font-size: 13px;
}

.hint.error {
  color: var(--danger);
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.actions .btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
