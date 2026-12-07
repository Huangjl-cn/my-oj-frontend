<template>
  <section class="emoji-picker" role="dialog" aria-label="表情">
    <div class="search">
      <AppIcon name="search" :size="15" />
      <input
        ref="searchInput"
        v-model="query"
        type="text"
        placeholder="搜表情"
        aria-label="搜表情"
        autocomplete="off"
        @keydown.esc.stop="emit('close')"
      />
    </div>

    <div v-if="tab === 'oj'" class="body stickers">
      <p v-if="stickerRefusal" class="hint">{{ stickerRefusal }}</p>
      <div v-else class="sticker-grid">
        <button
          v-for="sticker in STICKERS"
          :key="sticker.key"
          class="sticker"
          type="button"
          :aria-label="sticker.text"
          @click="emit('sticker', sticker.key)"
          @mouseenter="hover = { emoji: '', name: sticker.text }"
          @mouseleave="hover = null"
        >
          <StickerImage :name="sticker.key" :size="64" />
        </button>
      </div>
    </div>

    <div v-else ref="scroller" class="body" @scroll.passive="onScroll">
      <p v-if="error" class="hint">
        {{ error }}
        <button class="link" type="button" @click="load">重试</button>
      </p>
      <p v-else-if="!catalog" class="hint">加载中…</p>
      <template v-else-if="query.trim()">
        <p v-if="!results.length" class="hint">没找到</p>
        <div v-else class="grid">
          <button
            v-for="item in results"
            :key="item.emoji"
            class="cell"
            type="button"
            :aria-label="item.name"
            @click="pick(item.emoji)"
            @mouseenter="hover = item"
            @mouseleave="hover = null"
          >
            {{ item.emoji }}
          </button>
        </div>
      </template>
      <template v-else>
        <section
          v-if="recent.length"
          class="group"
          data-group="recent"
          aria-label="最近使用"
        >
          <h3>最近使用</h3>
          <div class="grid">
            <button
              v-for="emoji in recent"
              :key="emoji"
              class="cell"
              type="button"
              :aria-label="nameOf(emoji)"
              @click="pick(emoji)"
              @mouseenter="hover = { emoji, name: nameOf(emoji) }"
              @mouseleave="hover = null"
            >
              {{ emoji }}
            </button>
          </div>
        </section>
        <section
          v-for="group in catalog"
          :key="group.group"
          class="group"
          :data-group="group.group"
          :aria-label="groupName(group.group)"
        >
          <h3>{{ groupName(group.group) }}</h3>
          <div class="grid">
            <button
              v-for="item in group.items"
              :key="item.emoji"
              class="cell"
              type="button"
              :aria-label="item.name"
              @click="pick(item.emoji)"
              @mouseenter="hover = item"
              @mouseleave="hover = null"
            >
              {{ item.emoji }}
            </button>
          </div>
        </section>
      </template>
    </div>

    <footer>
      <p class="preview" aria-live="polite">
        <template v-if="hover">
          <span v-if="hover.emoji" class="preview-emoji">{{
            hover.emoji
          }}</span>
          {{ hover.name }}
        </template>
      </p>
      <nav class="tabs" aria-label="表情分类">
        <button
          v-if="recent.length"
          :class="['tab', { on: tab === 'recent' && !query }]"
          type="button"
          data-tip="最近使用"
          aria-label="最近使用"
          @click="jump('recent')"
        >
          <AppIcon name="clock" :size="16" />
        </button>
        <button
          v-for="group in EMOJI_GROUPS"
          :key="group.key"
          :class="['tab', { on: tab === group.key && !query }]"
          type="button"
          :data-tip="group.name"
          :aria-label="group.name"
          @click="jump(group.key)"
        >
          {{ group.icon }}
        </button>
        <button
          v-if="stickers"
          :class="['tab', 'oj', { on: tab === 'oj' }]"
          type="button"
          data-tip="OJ 表情"
          aria-label="OJ 表情"
          @click="tab = 'oj'"
        >
          OJ
        </button>
      </nav>
    </footer>
  </section>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineProps,
  nextTick,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";

import StickerImage from "@/components/chat/StickerImage.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import {
  EMOJI_GROUPS,
  EmojiCatalog,
  EmojiGroupKey,
  loadEmojiCatalog,
  loadRecentEmoji,
  rememberEmoji,
  searchEmoji,
} from "@/services/emoji";
import { STICKERS } from "@/services/stickers";

/**
 * 表情面板：上面搜索（中文），中间按分类连着排（点下面的分类跳过去），最后一页是 OJ 表情。
 * 点了不关，可以连着点；Esc 由外面关
 */
const props = defineProps({
  /** 存「最近使用」用 */
  userId: { type: String, default: "" },
  /** 显示 OJ 表情那一页（表情回应不用） */
  stickers: { type: Boolean, default: false },
  /** 现在发不了 OJ 表情的原因 */
  stickerRefusal: { type: String, default: "" },
});

const emit = defineEmits<{
  (event: "pick", emoji: string): void;
  (event: "sticker", key: string): void;
  (event: "close"): void;
}>();

type Tab = EmojiGroupKey | "recent" | "oj";

const catalog = shallowRef<EmojiCatalog | null>(null);
const error = ref("");
const query = ref("");
const tab = ref<Tab>("smileys");
const recent = ref<string[]>(props.userId ? loadRecentEmoji(props.userId) : []);
const hover = ref<{ emoji: string; name: string } | null>(null);
const scroller = ref<HTMLElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);

const names = computed(() => {
  const map = new Map<string, string>();
  catalog.value?.forEach((group) =>
    group.items.forEach((item) => map.set(item.emoji, item.name))
  );
  return map;
});

const nameOf = (emoji: string) => names.value.get(emoji) ?? "";
const groupName = (key: EmojiGroupKey) =>
  EMOJI_GROUPS.find((group) => group.key === key)?.name ?? "";

const results = computed(() =>
  catalog.value ? searchEmoji(catalog.value, query.value) : []
);

// 在 OJ 表情那页打字：回到表情，显示搜索结果
watch(query, (value) => {
  if (value.trim() && tab.value === "oj") tab.value = "smileys";
});

const load = async () => {
  error.value = "";
  try {
    catalog.value = await loadEmojiCatalog();
    if (recent.value.length) tab.value = "recent";
  } catch {
    error.value = "表情没加载出来";
  }
};

const pick = (emoji: string) => {
  if (props.userId) recent.value = rememberEmoji(props.userId, emoji);
  emit("pick", emoji);
};

const jump = async (key: Exclude<Tab, "oj">) => {
  query.value = "";
  tab.value = key;
  await nextTick();
  const section = scroller.value?.querySelector<HTMLElement>(
    `[data-group="${key}"]`
  );
  if (section && scroller.value) {
    scroller.value.scrollTop = section.offsetTop - scroller.value.offsetTop;
  }
};

/** 滚到哪一类，下面的分类就亮哪个 */
const onScroll = () => {
  const el = scroller.value;
  if (!el || query.value) return;
  const sections = el.querySelectorAll<HTMLElement>("[data-group]");
  let current = tab.value;
  for (const section of sections) {
    if (section.offsetTop - el.offsetTop <= el.scrollTop + 8) {
      current = section.dataset.group as Tab;
    }
  }
  tab.value = current;
};

onMounted(() => {
  void load();
  searchInput.value?.focus({ preventScroll: true });
});
</script>

<style scoped>
.emoji-picker {
  display: flex;
  flex-direction: column;
  width: 352px;
  max-width: calc(100vw - 24px);
  height: 380px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background: var(--panel);
  box-shadow: var(--shadow-float);
}

.search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 10px 4px;
  padding: 0 10px;
  height: 34px;
  border-radius: var(--radius-sm);
  background: var(--fill);
  color: var(--muted);
}

.search input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 13px;
}

.search:focus-within {
  box-shadow: var(--focus-ring);
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 8px 6px;
  overscroll-behavior: contain;
}

.group h3 {
  position: sticky;
  top: 0;
  z-index: 1;
  margin: 0;
  padding: 8px 4px 4px;
  background: var(--panel);
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.grid {
  display: grid;
  grid-template-columns: repeat(9, 1fr);
}

.cell {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  transition: background var(--motion-fast) ease,
    transform var(--motion-fast) var(--ease-out);
}

.cell:hover {
  background: var(--fill);
  transform: scale(1.12);
}

.cell:active {
  transform: scale(0.94);
}

.sticker-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  padding-top: 6px;
}

.sticker {
  display: grid;
  place-items: center;
  padding: 6px 0;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  cursor: pointer;
  transition: background var(--motion-fast) ease,
    transform var(--motion-fast) var(--ease-out);
}

.sticker:hover {
  background: var(--fill);
  transform: scale(1.06);
}

.hint {
  margin: 24px 0;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
}

footer {
  border-top: 1px solid var(--line);
}

.preview {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  margin: 0;
  padding: 0 12px;
  overflow: hidden;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.preview-emoji {
  font-size: 16px;
}

.tabs {
  display: flex;
  justify-content: space-between;
  padding: 0 6px 6px;
}

.tab {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--muted);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  filter: grayscale(0.7);
  opacity: 0.75;
  transition: background var(--motion-fast) ease,
    opacity var(--motion-fast) ease, filter var(--motion-fast) ease;
}

.tab:hover,
.tab.on {
  background: var(--fill);
  filter: none;
  opacity: 1;
}

.tab.oj {
  width: auto;
  padding: 0 7px;
  color: var(--ink);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
}
</style>
