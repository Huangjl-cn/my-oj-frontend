<template>
  <Teleport to="body">
    <Transition name="crop-dialog" appear>
      <div v-if="visible" class="dialog-backdrop" @click.self="close">
        <section
          class="crop-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="avatar-crop-title"
        >
          <header class="dialog-header">
            <h2 id="avatar-crop-title">上传头像</h2>
            <button
              class="icon-btn"
              type="button"
              aria-label="关闭"
              :disabled="uploading"
              @click="close"
            >
              <AppIcon name="close" :size="18" />
            </button>
          </header>

          <div class="crop-body">
            <div
              :class="['crop-frame', { dragging, ready: Boolean(size) }]"
              :style="{ width: `${FRAME}px`, height: `${FRAME}px` }"
              tabindex="0"
              role="group"
              aria-label="拖动调整位置，方向键移动，加减号缩放"
              @pointerdown="startDrag"
              @pointermove="drag"
              @pointerup="endDrag"
              @pointercancel="endDrag"
              @wheel.prevent="onWheel"
              @keydown="onKeydown"
            >
              <canvas ref="canvasRef" class="crop-canvas" />
              <span class="crop-mask" aria-hidden="true" />
              <p v-if="loadError" class="crop-state error">{{ loadError }}</p>
              <span v-else-if="!size" class="crop-state" aria-hidden="true">
                <AppIcon name="spinner" :size="20" class="spin" />
              </span>
            </div>

            <label class="zoom" :style="{ width: `${FRAME}px` }">
              <AppIcon name="image" :size="14" />
              <input
                type="range"
                min="1"
                :max="MAX_ZOOM"
                step="0.01"
                :value="zoom"
                :disabled="!size"
                aria-label="缩放"
                @input="onZoomInput"
              />
              <AppIcon name="image" :size="20" />
            </label>
          </div>

          <footer class="dialog-actions">
            <p v-if="uploadError" class="form-error">{{ uploadError }}</p>
            <button
              class="btn sm"
              type="button"
              :disabled="uploading"
              @click="close"
            >
              取消
            </button>
            <button
              class="btn primary sm"
              type="button"
              :disabled="!size || uploading"
              @click="confirm"
            >
              {{ uploading ? "上传中" : "使用" }}
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineProps,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
} from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import {
  CropView,
  ImageSize,
  MAX_ZOOM,
  initialView,
  moveView,
  renderAvatar,
  zoomOf,
  zoomView,
} from "@/services/avatarCrop";
import { MAX_SOURCE_BYTES, formatBytes, uploadAvatar } from "@/services/image";

/**
 * 裁头像：选好的图放进正方形框里，拖动、缩放（滑块、滚轮、键盘），
 * 「使用」时把框里的部分画成小方图传上去，把地址交给外面
 */
const props = defineProps<{
  visible: boolean;
  file: File | null;
}>();

const emit = defineEmits<{
  (event: "update:visible", visible: boolean): void;
  (event: "done", url: string): void;
}>();

/** 取景框边长（页面像素） */
const FRAME = 280;
/** 方向键一次挪多少 */
const KEY_STEP = 10;
/** 加减号、滚轮一格放大缩小多少 */
const ZOOM_STEP = 1.1;

const canvasRef = ref<HTMLCanvasElement | null>(null);
const bitmap = shallowRef<ImageBitmap | null>(null);
const view = ref<CropView>({ scale: 1, x: 0, y: 0 });
const loadError = ref("");
const uploadError = ref("");
const uploading = ref(false);
const dragging = ref(false);

const size = computed<ImageSize | null>(() =>
  bitmap.value
    ? { width: bitmap.value.width, height: bitmap.value.height }
    : null
);
const zoom = computed(() =>
  size.value ? zoomOf(view.value, size.value, FRAME) : 1
);

const release = () => {
  bitmap.value?.close();
  bitmap.value = null;
};

// 打开时读图：照片按拍摄方向摆正。换了图或关掉时，之前没读完的作废
let loadRequest = 0;
watch(
  () => [props.visible, props.file] as const,
  async ([visible, file]) => {
    const request = ++loadRequest;
    release();
    loadError.value = "";
    uploadError.value = "";
    if (!visible || !file) return;
    if (file.size > MAX_SOURCE_BYTES) {
      loadError.value = `图片过大（${formatBytes(file.size)}）`;
      return;
    }
    try {
      const decoded = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      if (request !== loadRequest) {
        decoded.close();
        return;
      }
      if (!decoded.width || !decoded.height) {
        decoded.close();
        loadError.value = "无法读取图片";
        return;
      }
      bitmap.value = decoded;
      view.value = initialView(
        { width: decoded.width, height: decoded.height },
        FRAME
      );
    } catch {
      if (request === loadRequest) loadError.value = "无法读取图片";
    }
  },
  { immediate: true }
);

// 框里的预览：按屏幕倍率画，高分屏不糊。关掉时图已经放掉了，留着最后一帧淡出
const draw = () => {
  const canvas = canvasRef.value;
  const image = bitmap.value;
  if (!canvas || !image) return;
  const ratio = window.devicePixelRatio || 1;
  const pixels = Math.round(FRAME * ratio);
  if (canvas.width !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, pixels, pixels);
  const { scale, x, y } = view.value;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    x * ratio,
    y * ratio,
    image.width * scale * ratio,
    image.height * scale * ratio
  );
};
watch([canvasRef, bitmap, view], draw, { flush: "post" });

const setZoom = (value: number) => {
  if (size.value) view.value = zoomView(view.value, value, size.value, FRAME);
};

const move = (dx: number, dy: number) => {
  if (size.value) view.value = moveView(view.value, dx, dy, size.value, FRAME);
};

const onZoomInput = (event: Event) => {
  setZoom(Number((event.target as HTMLInputElement).value));
};

// 拖动：按住后鼠标移出框也跟着走
let pointer: { id: number; x: number; y: number } | null = null;

const startDrag = (event: PointerEvent) => {
  if (!size.value || event.button !== 0) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  dragging.value = true;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
};

const drag = (event: PointerEvent) => {
  if (!pointer || event.pointerId !== pointer.id) return;
  move(event.clientX - pointer.x, event.clientY - pointer.y);
  pointer = { id: pointer.id, x: event.clientX, y: event.clientY };
};

const endDrag = () => {
  pointer = null;
  dragging.value = false;
};

const onWheel = (event: WheelEvent) => {
  // 按行滚的（Firefox）一行约 16 像素
  const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
  setZoom(zoom.value * Math.pow(ZOOM_STEP, -delta / 100));
};

const KEY_MOVES: Record<string, [number, number]> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
};

const onKeydown = (event: KeyboardEvent) => {
  const offset = KEY_MOVES[event.key];
  if (offset) {
    event.preventDefault();
    move(offset[0], offset[1]);
  } else if (event.key === "+" || event.key === "=") {
    event.preventDefault();
    setZoom(zoom.value * ZOOM_STEP);
  } else if (event.key === "-") {
    event.preventDefault();
    setZoom(zoom.value / ZOOM_STEP);
  }
};

const close = () => {
  if (!uploading.value) emit("update:visible", false);
};

const confirm = async () => {
  const image = bitmap.value;
  if (!image || uploading.value) return;
  uploading.value = true;
  uploadError.value = "";
  try {
    const file = await renderAvatar(image, view.value, FRAME);
    const url = await uploadAvatar(file);
    emit("done", url);
    emit("update:visible", false);
  } catch (error) {
    uploadError.value = error instanceof Error ? error.message : "上传失败";
  } finally {
    uploading.value = false;
  }
};

// 打开时 Esc 关闭
const onDocumentKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") close();
};
watch(
  () => props.visible,
  (visible) => {
    if (visible) document.addEventListener("keydown", onDocumentKeydown);
    else document.removeEventListener("keydown", onDocumentKeydown);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  loadRequest++;
  release();
  document.removeEventListener("keydown", onDocumentKeydown);
});
</script>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: center;
  padding: 20px;
  overflow: auto;
  background: rgba(9, 9, 11, 0.42);
  backdrop-filter: blur(4px);
}

.crop-dialog-enter-active,
.crop-dialog-leave-active {
  transition: opacity 180ms ease;
}

.crop-dialog-enter-active .crop-dialog,
.crop-dialog-leave-active .crop-dialog {
  transition: opacity var(--motion-standard) ease,
    transform var(--motion-standard) var(--ease-out);
}

.crop-dialog-enter-from,
.crop-dialog-leave-to,
.crop-dialog-enter-from .crop-dialog,
.crop-dialog-leave-to .crop-dialog {
  opacity: 0;
}

.crop-dialog-enter-from .crop-dialog,
.crop-dialog-leave-to .crop-dialog {
  transform: translateY(8px) scale(0.98);
}

/* 宽度跟着取景框：280 + 左右留白 + 边框 */
.crop-dialog {
  width: 322px;
  max-width: 100%;
  display: grid;
  gap: 14px;
  padding: 18px 20px 20px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-float);
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-right: -6px;
}

.dialog-header h2 {
  margin: 0;
  color: var(--ink);
  font-size: 17px;
  font-weight: 700;
}

.crop-body {
  display: grid;
  justify-items: center;
  gap: 12px;
}

.crop-frame {
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background: var(--fill);
  touch-action: none;
  user-select: none;
}

.crop-frame.ready {
  cursor: grab;
}

.crop-frame.dragging {
  cursor: grabbing;
}

.crop-frame:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.crop-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

/* 圆外压暗：头像显示成圆形 */
.crop-mask {
  position: absolute;
  inset: 0;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 50%;
  box-shadow: 0 0 0 999px rgba(9, 9, 11, 0.5);
  pointer-events: none;
}

.crop-state {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  color: var(--muted);
  font-size: 13.5px;
}

.crop-state.error {
  color: var(--danger);
}

.spin {
  animation: crop-spin 0.9s linear infinite;
}

@keyframes crop-spin {
  to {
    transform: rotate(360deg);
  }
}

.zoom {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--muted);
}

.zoom input {
  flex: 1;
  min-width: 0;
  accent-color: var(--primary);
  cursor: pointer;
}

.zoom input:disabled {
  cursor: default;
}

.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.dialog-actions .form-error {
  margin: 0 auto 0 0;
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }

  .crop-dialog-enter-active .crop-dialog,
  .crop-dialog-leave-active .crop-dialog {
    transition-duration: 120ms;
  }

  .crop-dialog-enter-from .crop-dialog,
  .crop-dialog-leave-to .crop-dialog {
    transform: none;
  }
}
</style>
