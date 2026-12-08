<template>
  <div ref="viewerRoot" class="markdown-viewer">
    <Viewer :value="props.value" :plugins="plugins" />
  </div>
</template>

<script setup lang="ts">
import gfm from "@bytemd/plugin-gfm";
import highlight from "@bytemd/plugin-highlight";
import math from "@bytemd/plugin-math";
import { Viewer } from "@bytemd/vue-next";
import "bytemd/dist/index.css";
import "katex/dist/katex.css";
import {
  defineProps,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
  withDefaults,
} from "vue";

import codeTabs from "@/components/editor/codeTabs";
import markdownFigures from "@/components/editor/markdownFigures";
import "@/components/editor/markdownFigures.css";
import markdownImages from "@/components/editor/markdownImages";
import "@/components/editor/markdownImages.css";
import { copyText } from "@/utils/copyText";

interface Props {
  value: string;
  /** 点图片、画的图打开大图；卡片里的摘要（点了打开整篇）传 false */
  zoom?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  value: () => "",
  zoom: true,
});

// markdownFigures：图片调大小、画图（tree / list / grid）、相邻的图合成图组、点开看大图，
// 要在 highlight、codeTabs 之前（画图的代码块先换成图，不被当成代码合并）；
// codeTabs：相邻的不同语言代码块合成一个带标签页的代码框；markdownImages：图片滚到附近才加载
const plugins = [
  gfm(),
  markdownFigures({ zoom: props.zoom }),
  highlight(),
  math(),
  codeTabs(),
  markdownImages(),
];

const viewerRoot = ref<HTMLElement | null>(null);
const copyTimers = new WeakMap<
  HTMLButtonElement,
  ReturnType<typeof setTimeout>
>();

const enhanceCodeBlocks = async () => {
  await nextTick();
  const root = viewerRoot.value;
  if (!root) return;

  root.querySelectorAll<HTMLPreElement>("pre").forEach((pre) => {
    if (pre.dataset.copyReady === "true") return;
    const code = pre.querySelector("code");
    if (!code) return;

    pre.dataset.copyReady = "true";
    const wrapper = document.createElement("div");
    wrapper.className = "markdown-code-block";
    pre.parentNode?.insertBefore(wrapper, pre);
    wrapper.appendChild(pre);

    const button = document.createElement("button");
    button.className = "markdown-code-copy";
    button.type = "button";
    button.title = "复制代码";
    button.setAttribute("aria-label", "复制代码");
    button.textContent = "复制";
    button.addEventListener("click", async () => {
      button.disabled = true;
      const success = await copyText(code.textContent ?? "");
      button.textContent = success ? "已复制" : "复制失败";
      button.classList.toggle("copied", success);
      button.classList.toggle("failed", !success);
      if (!success) button.disabled = false;
      const timer = copyTimers.get(button);
      if (timer) clearTimeout(timer);
      copyTimers.set(
        button,
        setTimeout(() => {
          button.textContent = "复制";
          button.disabled = false;
          button.classList.remove("copied", "failed");
          copyTimers.delete(button);
        }, 1600)
      );
    });
    wrapper.appendChild(button);
  });
};

watch(
  () => props.value,
  () => {
    void enhanceCodeBlocks();
  },
  { flush: "post" }
);

// 图片加载失败（外站删图、没权限看）时换成虚线框样式；error 事件不冒泡，在捕获阶段接
const markBrokenImage = (event: Event) => {
  if (event.target instanceof HTMLImageElement) {
    event.target.classList.add("img-broken");
  }
};

onMounted(() => {
  void enhanceCodeBlocks();
  viewerRoot.value?.addEventListener("error", markBrokenImage, true);
});

onBeforeUnmount(() => {
  const root = viewerRoot.value;
  root?.removeEventListener("error", markBrokenImage, true);
  root
    ?.querySelectorAll<HTMLButtonElement>(".markdown-code-copy")
    .forEach((button) => {
      const timer = copyTimers.get(button);
      if (timer) clearTimeout(timer);
      copyTimers.delete(button);
    });
});
</script>

<style>
.markdown-body {
  font-family: var(--font-sans) !important;
  color: var(--body) !important;
  line-height: 1.8 !important;
  /* 长链接、长的行内代码可以在任意处断行，不把栏位撑宽 */
  overflow-wrap: anywhere;
}

/* 内容不能比所在的栏宽：代码块、表格、公式太宽时各自左右滑动，页面本身不出现横向滚动。
   题面、题解、笔记、鸭鸭的回答都用这一份，用的地方不要再各自补 overflow */

.markdown-code-block {
  position: relative;
  margin: 16px 0;
}

.markdown-body h1,
.markdown-body h2,
.markdown-body h3,
.markdown-body h4 {
  font-family: var(--font-sans) !important;
  font-weight: 700 !important;
  color: var(--ink) !important;
  letter-spacing: -0.01em !important;
}

.markdown-body code {
  font-family: var(--font-mono) !important;
  font-size: 12.5px !important;
  background: var(--fill) !important;
  color: var(--ink) !important;
  padding: 2px 6px !important;
  border-radius: 6px !important;
}

.markdown-body pre {
  max-width: 100%;
  margin: 0 !important;
  padding: 14px 16px !important;
  overflow-x: auto;
  background: var(--code-surface) !important;
  border: none !important;
  border-radius: 14px !important;
}

/* 复制按钮平时藏起来，鼠标移到代码块上才出现 */
.markdown-code-copy {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  min-height: 26px;
  padding: 3px 10px;
  color: var(--muted);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-pill);
  font-family: var(--font-sans);
  font-size: 12px;
  cursor: pointer;
  opacity: 0;
  transition: color var(--motion-fast) ease,
    background-color var(--motion-fast) ease,
    border-color var(--motion-fast) ease;
}

.markdown-code-block:hover .markdown-code-copy,
.markdown-code-copy:focus-visible,
.markdown-code-copy.copied,
.markdown-code-copy.failed {
  opacity: 1;
}

.markdown-code-copy:hover {
  color: var(--ink);
  border-color: var(--line-strong);
}

.markdown-code-copy.copied {
  color: var(--success);
  animation: code-copy-confirmed 420ms ease-out;
}

.markdown-code-copy.failed {
  color: var(--danger);
}

.markdown-code-copy:disabled {
  cursor: default;
}

@keyframes code-copy-confirmed {
  0% {
    transform: scale(0.96);
  }
  55% {
    transform: scale(1.04);
  }
  100% {
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .markdown-code-copy.copied {
    animation: none;
  }
}

/* 代码块跟着主题：正文用 --code-ink，token 颜色在 styles/code.css */
.markdown-body pre code {
  color: var(--code-ink) !important;
  background: transparent !important;
  padding: 0 !important;
  font-family: var(--font-mono) !important;
  font-size: 13px !important;
  line-height: 1.65 !important;
}

/* 全局样式把内边距清成了 0：列表要自己留出缩进，圆点和序号才不会挂到正文外面 */
.markdown-body ul,
.markdown-body ol {
  padding-left: 1.5em;
}

.markdown-body ul {
  list-style: disc;
}

.markdown-body ol {
  list-style: decimal;
}

.markdown-body ul ul,
.markdown-body ol ul {
  list-style: circle;
}

.markdown-body li + li {
  margin-top: 0.25em;
}

.markdown-body li > p {
  margin: 0;
}

.markdown-body li > ul,
.markdown-body li > ol {
  margin: 0.25em 0 0 !important;
}

.markdown-body li::marker {
  color: var(--faint);
}

/* 任务列表：勾选框代替圆点 */
.markdown-body li.task-list-item {
  list-style: none;
}

.markdown-body li.task-list-item input {
  margin: 0 6px 0 -1.3em;
  vertical-align: -1px;
}

.markdown-body hr {
  height: 0;
  margin: 16px 0;
  border: none;
  border-top: 1px solid var(--line);
}

/* 图片的样式在 markdownImages.css（编辑器预览也用） */

.markdown-body a {
  color: var(--info);
  text-decoration: none;
}

.markdown-body a:hover {
  text-decoration: underline;
}

/* 公式（KaTeX）：行内的跟正文一样大，单独一行的太宽时左右滑动 */
.markdown-body .katex {
  font-size: 1.05em;
}

.markdown-body .katex-display {
  margin: 10px 0;
  padding: 2px 0;
  overflow-x: auto;
  overflow-y: hidden;
}

/* 表格：宽度跟内容走，超过栏宽时这一块左右滑动 */
.markdown-body table {
  display: block;
  width: max-content;
  max-width: 100%;
  overflow-x: auto;
  overflow-wrap: normal;
  border-collapse: collapse !important;
}

.markdown-body table th,
.markdown-body table td {
  border: 1px solid var(--line) !important;
  padding: 8px 12px !important;
}

.markdown-body table th {
  background: var(--fill) !important;
  font-weight: 600 !important;
}
</style>
