<template>
  <div :class="['json-tree', { root }]">
    <template v-if="branch">
      <div v-if="root" class="jt-line">
        <span class="jt-punct">{{ brackets[0] }}</span>
      </div>
      <button
        v-else
        class="jt-line jt-toggle"
        type="button"
        :aria-expanded="open"
        @click="open = !open"
      >
        <AppIcon
          name="chevron-right"
          :size="11"
          :stroke-width="2.4"
          :class="['jt-arrow', { open }]"
        />
        <template v-if="name != null">
          <span class="jt-key">{{ formatJsonKey(name) }}</span
          ><span class="jt-punct">: </span>
        </template>
        <span v-if="open" class="jt-punct">{{ brackets[0] }}</span>
        <template v-else>
          <span
            v-for="(token, index) in preview"
            :key="index"
            :class="`jt-${token.kind}`"
            >{{ token.text }}</span
          ><span class="jt-punct">{{ comma }}</span>
        </template>
      </button>
      <template v-if="open">
        <div class="jt-children">
          <JsonTree
            v-for="(child, index) in children"
            :key="index"
            :value="child.value"
            :name="child.key"
            :last="index === children.length - 1"
          />
        </div>
        <div class="jt-line">
          <span class="jt-punct">{{ brackets[1] }}{{ comma }}</span>
        </div>
      </template>
    </template>
    <div v-else class="jt-line jt-leaf">
      <template v-if="name != null">
        <span class="jt-key">{{ formatJsonKey(name) }}</span
        ><span class="jt-punct">: </span>
      </template>
      <span :class="`jt-${leaf.kind}`">{{ leaf.text }}</span
      ><span class="jt-punct">{{ comma }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, defineProps, PropType, ref } from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import {
  formatJsonKey,
  isJsonBranch,
  jsonBrackets,
  jsonChildren,
  jsonLeaf,
  jsonPreview,
} from "@/services/jsonTree";

/**
 * 一层层展开的 JSON，像浏览器控制台：最外层打开，里面的对象和数组收起时显示一行预览，点了再展开。
 */
const props = defineProps({
  value: { type: null as unknown as PropType<unknown>, required: true },
  /** 键名；最外层和数组里的项没有 */
  name: { type: String as PropType<string | null>, default: null },
  /** 最外层：一直展开，没有箭头 */
  root: { type: Boolean, default: false },
  /** 是不是同一层的最后一项（不加逗号） */
  last: { type: Boolean, default: true },
});

const open = ref(props.root);

const branch = computed(() => isJsonBranch(props.value));
const brackets = computed(() => jsonBrackets(props.value));
const children = computed(() => jsonChildren(props.value));
const preview = computed(() => jsonPreview(props.value));
const leaf = computed(() => jsonLeaf(props.value));
const comma = computed(() => (props.last ? "" : ","));
</script>

<style scoped>
.json-tree {
  --jt-gutter: 14px;
  min-width: 0;
  color: var(--code-ink);
  font: 12px/1.7 var(--font-mono);
}

/* 每行左边留一格放箭头，能展开的和不能展开的键名对齐 */
.jt-line {
  position: relative;
  display: block;
  min-width: 0;
  padding-left: var(--jt-gutter);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 最外层的括号顶格 */
.root > .jt-line {
  padding-left: 0;
}

.jt-children {
  padding-left: var(--jt-gutter);
}

.root > .jt-children {
  padding-left: 0;
}

/* 值（说明之类的长字符串）折行显示全，不省略 */
.jt-leaf {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.jt-toggle {
  width: 100%;
  padding: 0 0 0 var(--jt-gutter);
  border: none;
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.jt-toggle:hover .jt-key {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.jt-arrow {
  position: absolute;
  top: 50%;
  left: 1px;
  margin-top: -5.5px;
  color: var(--faint);
  transition: transform var(--motion-fast) var(--ease-out);
}

.jt-arrow.open {
  transform: rotate(90deg);
}

.jt-key {
  color: var(--sx-function);
}

.jt-string {
  color: var(--sx-type);
}

.jt-number,
.jt-boolean,
.jt-null {
  color: var(--sx-number);
}

.jt-punct {
  color: var(--code-ink);
}

@media (prefers-reduced-motion: reduce) {
  .jt-arrow {
    transition: none;
  }
}
</style>
