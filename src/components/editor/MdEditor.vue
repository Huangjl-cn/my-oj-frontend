<template>
  <Editor
    :value="value"
    :mode="mode"
    :plugins="plugins"
    :locale="zhHans"
    @change="handleChange"
  />
</template>

<script setup lang="ts">
import gfm from "@bytemd/plugin-gfm";
import highlight from "@bytemd/plugin-highlight";
import { Editor } from "@bytemd/vue-next";
import gfmZhHans from "@bytemd/plugin-gfm/locales/zh_Hans.json";
import math from "@bytemd/plugin-math";
import mathZhHans from "@bytemd/plugin-math/locales/zh_Hans.json";
import "katex/dist/katex.css";
import "bytemd/dist/index.css";
import zhHans from "bytemd/locales/zh_Hans.json";
import message from "@arco-design/web-vue/es/message";
import { computed, withDefaults, defineProps } from "vue";

import codeTabs from "@/components/editor/codeTabs";
import imageUpload from "@/components/editor/imageUpload";
import markdownFigures from "@/components/editor/markdownFigures";
import "@/components/editor/markdownFigures.css";
import markdownImages from "@/components/editor/markdownImages";
import "@/components/editor/markdownImages.css";
import { ImagePurpose, uploadImage } from "@/services/image";

interface Props {
  value: string;
  mode?: string;
  handleChange: (v: string) => void;
  /** 给了就能传图片（粘贴、拖进来、工具栏按钮），图片用在哪：笔记 / 题面题解 */
  imageUsage?: ImagePurpose;
}

const props = withDefaults(defineProps<Props>(), {
  value: () => "",
  mode: () => "split",
  handleChange: () => undefined,
  imageUsage: undefined,
});

// 编辑器和 gfm 插件的按钮、提示都用中文；预览和 MdViewer 一样画图、合图组、合并代码标签页、处理图片。
// markdownFigures 还在工具栏加「画图」，在预览里拖图片改大小
const plugins = computed(() => {
  const list = [
    gfm({ locale: gfmZhHans }),
    markdownFigures(),
    highlight(),
    math({ locale: mathZhHans }),
    codeTabs(),
    markdownImages(),
  ];
  const usage = props.imageUsage;
  if (usage) {
    list.push(
      imageUpload({
        upload: (file) => uploadImage(file, usage),
        onError: (text) => message.error(text),
      })
    );
  }
  return list;
});
</script>

<style>
.bytemd {
  height: 400px !important;
  min-height: 300px;
  border: 1px solid var(--line) !important;
  border-radius: var(--radius-md) !important;
  background: var(--panel) !important;
  color: var(--ink) !important;
}

.bytemd .bytemd-toolbar {
  background: var(--fill) !important;
  border-bottom: 1px solid var(--line) !important;
  border-radius: var(--radius-md) var(--radius-md) 0 0 !important;
}

.bytemd .bytemd-toolbar-icon {
  color: var(--muted) !important;
  border-radius: var(--radius-sm) !important;
}

.bytemd .bytemd-toolbar-icon:hover {
  color: var(--ink) !important;
  background: var(--fill-strong) !important;
}

.bytemd .bytemd-toolbar-icon.bytemd-toolbar-icon-active {
  color: var(--ink) !important;
}

.bytemd .bytemd-body,
.bytemd .bytemd-editor,
.bytemd .bytemd-preview,
.bytemd .bytemd-sidebar {
  background: var(--panel) !important;
}

.bytemd-split .bytemd-preview,
.bytemd .bytemd-sidebar {
  border-left: 1px solid var(--line) !important;
}

.bytemd .bytemd-editor .CodeMirror {
  background: var(--panel) !important;
  color: var(--ink) !important;
  font-family: var(--font-mono) !important;
  font-size: 13.5px !important;
}

.bytemd .CodeMirror-gutters,
.bytemd .CodeMirror-gutter-filler,
.bytemd .CodeMirror-scrollbar-filler {
  background: var(--panel) !important;
  border-color: var(--line) !important;
}

.bytemd .CodeMirror-cursor {
  border-left-color: var(--ink) !important;
}

.bytemd .CodeMirror-selected,
.bytemd .CodeMirror-focused .CodeMirror-selected {
  background: var(--fill-strong) !important;
}

.bytemd .bytemd-preview .markdown-body {
  font-family: var(--font-sans) !important;
  color: var(--body) !important;
}

.bytemd .bytemd-status {
  background: var(--fill) !important;
  border-top: 1px solid var(--line) !important;
  border-radius: 0 0 var(--radius-md) var(--radius-md) !important;
  color: var(--muted) !important;
  font-family: var(--font-sans) !important;
  font-size: 12px !important;
}

.bytemd .bytemd-status-left,
.bytemd .bytemd-status-right {
  background: transparent !important;
  color: inherit !important;
}

.bytemd .bytemd-status input {
  accent-color: var(--primary);
}

.bytemd-toolbar-icon.bytemd-tippy.bytemd-tippy-right:last-child {
  display: none;
}

/*
 * 全屏：ByteMD 只给了 position: fixed，没给层级，做题页里排在后面的代码面板、陪练面板会盖在它上面。
 * 层级比陪练面板（2000）高、比弹窗（3000）低，删除确认这类弹窗照样出现在上面
 */
.bytemd.bytemd-fullscreen {
  z-index: 2500;
  border-radius: 0 !important;
}

.bytemd.bytemd-fullscreen .bytemd-toolbar,
.bytemd.bytemd-fullscreen .bytemd-status {
  border-radius: 0 !important;
}
</style>
