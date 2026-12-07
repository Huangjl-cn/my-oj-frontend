import type { Component } from "vue";

/**
 * 代码高亮（highlight.js）单独一个包：聊天里第一次出现代码块时才加载，所有消息共用这一次
 */
let loaded: Component | null = null;
let loading: Promise<Component> | null = null;

export const loadedCodeBlock = () => loaded;

export const loadCodeBlock = () =>
  (loading ??= import("@/components/editor/CodeBlock.vue").then(
    (module) => (loaded = module.default)
  ));
