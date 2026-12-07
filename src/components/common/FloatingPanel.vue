<template>
  <Teleport to="body">
    <div
      v-if="anchor"
      ref="root"
      class="floating-panel"
      :style="style"
      @pointerdown.stop
    >
      <slot />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import {
  defineEmits,
  defineExpose,
  defineProps,
  nextTick,
  onBeforeUnmount,
  PropType,
  ref,
  watch,
} from "vue";

/**
 * 贴着某个按钮弹出的小面板（放在 body 下，滚动区域的 overflow 挡不住）：优先在按钮上面，
 * 上面放不下就放下面；点外面、按 Esc、按钮被滚走时关掉（点按钮本身由按钮自己开关）
 */
const props = defineProps({
  /** 贴着哪个元素；为空就不显示 */
  anchor: { type: Object as PropType<HTMLElement | null>, default: null },
  /** start 左边对齐按钮，end 右边对齐 */
  align: { type: String as PropType<"start" | "end">, default: "start" },
});

const emit = defineEmits<{ (event: "close"): void }>();

const GAP = 8;
const root = ref<HTMLElement | null>(null);
const style = ref<Record<string, string>>({ visibility: "hidden" });

const place = () => {
  const anchor = props.anchor;
  const panel = root.value;
  if (!anchor || !panel) return;
  const at = anchor.getBoundingClientRect();
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  const above = at.top - height - GAP;
  const top =
    above >= GAP
      ? above
      : Math.min(at.bottom + GAP, innerHeight - height - GAP);
  const preferred = props.align === "end" ? at.right - width : at.left;
  const left = Math.max(GAP, Math.min(preferred, innerWidth - width - GAP));
  style.value = { top: `${Math.max(GAP, top)}px`, left: `${left}px` };
};

const close = () => emit("close");

const onPointerDown = (event: PointerEvent) => {
  const target = event.target as Node | null;
  if (target && props.anchor?.contains(target)) return;
  close();
};
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") close();
};
/** 只有按钮跟着滚走了才关：滚的是整页，或者是包着按钮的那块 */
const onScroll = (event: Event) => {
  const target = event.target as Node | null;
  if (!target || root.value?.contains(target)) return;
  if (props.anchor && !target.contains(props.anchor)) return;
  close();
};

const detach = () => {
  document.removeEventListener("pointerdown", onPointerDown);
  document.removeEventListener("keydown", onKeydown);
  window.removeEventListener("scroll", onScroll, true);
  window.removeEventListener("resize", close);
};

watch(
  () => props.anchor,
  async (anchor) => {
    detach();
    style.value = { visibility: "hidden" };
    if (!anchor) return;
    await nextTick();
    place();
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeydown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
  },
  { immediate: true }
);

onBeforeUnmount(detach);

/** 里面的内容变了（比如从一排表情换成整个面板）时重新摆位置 */
defineExpose({ place });
</script>

<style scoped>
.floating-panel {
  position: fixed;
  z-index: 2600;
  animation: float-in var(--motion-fast) var(--ease-out);
}

@keyframes float-in {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .floating-panel {
    animation: none;
  }
}
</style>
