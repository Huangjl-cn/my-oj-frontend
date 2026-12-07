<template>
  <main
    :class="['welcome', { dark: isDark, diving }]"
    @wheel.passive="onWheel"
    @touchstart.passive="onTouchStart"
    @touchend.passive="onTouchEnd"
  >
    <SeaScene :avoid="statementRef" />

    <header class="corner top-left">
      <router-link class="brand" to="/" aria-label="MyOJ 首页">
        <CompanionAvatar :size="30" />
        <span>MyOJ</span>
      </router-link>
    </header>

    <nav class="corner top-right" aria-label="去别处">
      <button
        class="link tip-down tip-end"
        type="button"
        :data-tip="isDark ? '浅色模式' : '深色模式'"
        :aria-label="isDark ? '切换为浅色模式' : '切换为深色模式'"
        @click="toggleTheme"
      >
        <AppIcon :name="isDark ? 'sun' : 'moon'" :size="16" />
      </button>
      <router-link v-if="guest" class="link" to="/user/login">登录</router-link>
      <router-link class="link" to="/questions">
        题库 <span aria-hidden="true">↗</span>
      </router-link>
    </nav>

    <h1 ref="statementRef" class="slogan">
      在题海里，<br class="slogan-break" />慢慢游。
    </h1>

    <button class="dive-cue" type="button" @click="dive">
      <span class="cue-label">潜入题海</span>
      <svg
        class="cue-arrow"
        viewBox="0 0 24 40"
        width="18"
        height="30"
        aria-hidden="true"
      >
        <path d="M12 2v34M3 27l9 9 9-9" />
      </svg>
    </button>

    <footer class="corner bottom-left">
      <span class="caps">MyOJ · Online Judge</span>
      <a
        class="icp"
        href="http://beian.miit.gov.cn/"
        target="_blank"
        rel="noopener noreferrer"
      >
        渝ICP备2026019190号
      </a>
    </footer>

    <p v-if="questionCount != null" class="corner bottom-right">
      <b class="num">{{ questionCount }}</b> 道题<span
        class="cursor"
        aria-hidden="true"
      />
    </p>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useStore } from "vuex";

import { isGuestUser } from "@/access/welcome";
import SeaScene from "@/components/brand/SeaScene.vue";
import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { startDive } from "@/composables/useDive";
import { useTheme } from "@/composables/useTheme";
import { QuestionControllerService } from "../../../generated";

/**
 * 介绍页：没登录的人打开首页时看到（见 access/welcome.ts），登录了的人从页脚「关于」进来。
 * 一片海铺满窗口，中间一句标语，下面「潜入题海」：点它（或往下滚、往上滑、按回车 / 空格 / ↓）
 * 镜头沉进海里，泡泡过后到题库（过场是 App.vue 里的 DiveTransition）。四个角放品牌、入口、备案号和题目数。
 * 标语的字体只截了这几个字（assets/fonts/slogan-serif.woff2），改字要重新截：scripts/build-slogan-font.mjs
 */
const store = useStore();
const { isDark, toggleTheme } = useTheme();
const guest = computed(() => isGuestUser(store.state.user.loginUser));

const statementRef = ref<HTMLElement | null>(null);

const QUESTIONS = "/questions";
const router = useRouter();
const diving = ref(false);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/** 潜入题海：去题库；减少动态效果时直接过去 */
const dive = () => {
  if (diving.value) return;
  if (reduceMotion.matches) {
    void router.push(QUESTIONS);
    return;
  }
  diving.value = true;
  startDive(QUESTIONS);
};

// 往下滚：触控板一次给很多个小的，攒够了才算
let wheelSum = 0;
let wheelTimer = 0;
const onWheel = (event: WheelEvent) => {
  if (event.deltaY <= 0) return;
  wheelSum += event.deltaY;
  window.clearTimeout(wheelTimer);
  wheelTimer = window.setTimeout(() => (wheelSum = 0), 400);
  if (wheelSum >= 40) dive();
};

// 手机上往上滑
let touchY: number | null = null;
const onTouchStart = (event: TouchEvent) => {
  touchY = event.touches[0]?.clientY ?? null;
};
const onTouchEnd = (event: TouchEvent) => {
  const endY = event.changedTouches[0]?.clientY;
  if (touchY != null && endY != null && touchY - endY > 50) dive();
  touchY = null;
};

// 回车、空格、↓、PageDown；焦点在链接或按钮上时按它们自己的
const DIVE_KEYS = new Set(["Enter", " ", "ArrowDown", "PageDown"]);
const onKeydown = (event: KeyboardEvent) => {
  if (!DIVE_KEYS.has(event.key) || event.altKey || event.ctrlKey) return;
  if (event.metaKey) return;
  const target = event.target as HTMLElement | null;
  if (target?.closest("a, button, input, textarea, select, [contenteditable]"))
    return;
  event.preventDefault();
  dive();
};
onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  window.clearTimeout(wheelTimer);
});

// 右下角：题库里有多少道题（不用登录也能取）
const questionCount = ref<number | null>(null);
onMounted(async () => {
  try {
    const response = await QuestionControllerService.listQuestionVoByPage({
      current: 1,
      pageSize: 1,
    });
    if (response.code === 0) questionCount.value = response.data?.total ?? 0;
  } catch {
    // 数字只是点缀，取不到就不显示
  }
});
</script>

<style scoped>
/* 标语的字体：思源宋体（Noto Serif CJK SC，SIL OFL 1.1）里只截了标语的字 */
@font-face {
  font-family: "MyOJ Slogan";
  src: url("@/assets/fonts/slogan-serif.woff2") format("woff2");
  font-display: block;
}

/* 文字下面垫一层和天空同色的光晕，压在海和星星上也看得清 */
.welcome {
  --halo: var(--line);
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  color: var(--ink);
}

.welcome.dark {
  --halo: var(--fill);
}

.corner {
  position: fixed;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 12px;
  letter-spacing: 0.04em;
  text-shadow: 0 0 10px var(--halo), 0 0 3px var(--halo);
}

.top-left {
  top: 32px;
  left: 44px;
}

.top-right {
  top: 36px;
  right: 44px;
}

.bottom-left {
  bottom: 30px;
  left: 44px;
  display: grid;
  gap: 6px;
  justify-items: start;
}

.bottom-right {
  bottom: 30px;
  right: 44px;
  gap: 0;
  color: var(--muted);
  font-size: 11.5px;
}

.bottom-right b {
  margin-right: 4px;
  color: var(--ink);
  font-weight: 600;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: inherit;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-decoration: none;
  --mascot-fill: var(--halo);
}

.link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-decoration: none;
  cursor: pointer;
}

.link:hover {
  text-decoration: underline;
  text-underline-offset: 5px;
}

.caps {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.icp {
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.02em;
  text-decoration: none;
}

.icp:hover {
  color: var(--ink);
}

.cursor {
  display: inline-block;
  width: 7px;
  height: 12px;
  margin-left: 6px;
  background: var(--ink);
  vertical-align: -2px;
  animation: blink 1.1s steps(1) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

/* ===== 标语：思源宋体，坐在天空正中偏下；海平线在屏幕高度的 62%（seaScene.ts 的 HORIZON） ===== */
.slogan {
  position: fixed;
  z-index: 1;
  left: 50%;
  bottom: calc(38% + 17vh);
  width: max-content;
  max-width: calc(100vw - 40px);
  margin: 0;
  transform: translateX(-50%);
  color: var(--ink);
  font-family: "MyOJ Slogan", "Noto Serif SC", "Noto Serif CJK SC",
    "Source Han Serif SC", "Songti SC", serif;
  font-size: clamp(38px, 4.4vw, 72px);
  font-weight: 400;
  line-height: 1.3;
  letter-spacing: 0.14em;
  /* 标点用半角宽，「，」后面不会空出一大块 */
  font-feature-settings: "halt";
  /* 字距加在每个字后面，左边补上同样宽，整句才居中 */
  padding-left: 0.14em;
  text-align: center;
  text-shadow: 0 0 28px var(--halo), 0 0 4px var(--halo);
  animation: slogan-in 1.4s var(--ease-out) backwards;
}

.slogan-break {
  display: none;
}

@keyframes slogan-in {
  from {
    opacity: 0;
    transform: translate(-50%, 10px);
  }
}

/* ===== 潜入题海：贴在海平线上方，箭头指进海里，轻轻上下浮 ===== */
.dive-cue {
  position: fixed;
  z-index: 1;
  left: 50%;
  bottom: calc(38% + 18px);
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: 8px 14px;
  border: none;
  border-radius: var(--radius-md);
  background: none;
  color: color-mix(in srgb, var(--ink) 72%, transparent);
  font: inherit;
  transform: translateX(-50%);
  cursor: pointer;
  animation: cue-in 1.4s 0.5s var(--ease-out) backwards;
  transition: color var(--motion-fast) ease;
}

.dive-cue:hover,
.dive-cue:focus-visible {
  outline: none;
  color: var(--ink);
}

.dive-cue:focus-visible .cue-label {
  text-decoration: underline;
  text-underline-offset: 6px;
}

.cue-label {
  font-size: 12.5px;
  letter-spacing: 0.42em;
  /* 字距加在每个字后面，最后一个字后面那段补回来才居中 */
  margin-right: -0.42em;
  text-shadow: 0 0 10px var(--halo), 0 0 3px var(--halo);
}

.cue-arrow {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  filter: drop-shadow(0 0 6px var(--halo));
  animation: cue-bob 2.4s ease-in-out infinite;
}

.dive-cue:hover .cue-arrow {
  animation-duration: 1.2s;
}

@keyframes cue-in {
  from {
    opacity: 0;
  }
}

@keyframes cue-bob {
  50% {
    transform: translateY(7px);
  }
}

/* ===== 潜下去：字淡掉，镜头往下沉（SeaScene 的 sinking），天空没了以后 DiveTransition 的泡泡冒上来 ===== */
.corner,
.slogan,
.dive-cue {
  transition: opacity 0.3s ease, translate 0.45s var(--ease-out);
}

.diving .corner,
.diving .slogan,
.diving .dive-cue {
  opacity: 0;
  pointer-events: none;
}

.diving .slogan {
  translate: 0 -14px;
}

.diving .dive-cue {
  translate: 0 18px;
}

@media (prefers-reduced-motion: reduce) {
  .cursor,
  .slogan,
  .dive-cue,
  .cue-arrow {
    animation: none;
  }
}

@media (max-width: 720px) {
  .top-left,
  .bottom-left {
    left: 20px;
  }

  .top-right {
    right: 20px;
  }

  .bottom-right {
    display: none;
  }

  .slogan-break {
    display: inline;
  }
}
</style>
