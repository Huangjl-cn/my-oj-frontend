<template>
  <div class="message-content">
    <template v-for="(part, index) in parts" :key="index">
      <template v-if="part.kind === 'code'">
        <component
          :is="codeBlock"
          v-if="codeBlock"
          class="message-code"
          :code="part.code"
          :language="part.language"
        />
        <!-- 高亮组件还没加载完时先按等宽文字显示，不让代码晚几秒才出来 -->
        <pre
          v-else
          class="message-code plain"
        ><code>{{ part.code }}</code></pre>
      </template>
      <a
        v-else-if="part.kind === 'link'"
        class="message-link"
        :href="part.text"
        target="_blank"
        rel="noopener noreferrer"
        >{{ part.text }}</a
      >
      <span v-else class="message-text">{{ part.text }}</span>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { computed, defineProps, shallowRef, watchEffect } from "vue";

import {
  loadCodeBlock,
  loadedCodeBlock,
} from "@/components/chat/codeBlockLoader";
import { parseMessageText } from "@/services/chat";

const props = defineProps({
  content: { type: String, required: true },
});

const parts = computed(() => parseMessageText(props.content));

const codeBlock = shallowRef<Component | null>(loadedCodeBlock());

watchEffect(() => {
  if (codeBlock.value || !parts.value.some((part) => part.kind === "code")) {
    return;
  }
  void loadCodeBlock().then((component) => (codeBlock.value = component));
});
</script>

<style scoped>
.message-content {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.message-link {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.message-code {
  margin: 6px 0;
  white-space: normal;
}

.message-code:first-child {
  margin-top: 2px;
}

.message-code:last-child {
  margin-bottom: 2px;
}

.message-code.plain {
  overflow-x: auto;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  background: var(--code-surface);
  color: var(--code-ink);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre;
}
</style>
