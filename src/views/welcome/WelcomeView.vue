<template>
  <main :class="['welcome', { dark: isDark }]">
    <SeaScene :avoid="statementRef" :talk="duckTalk" />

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

    <section ref="statementRef" class="statement">
      <p>
        <span class="mono">MyOJ</span> 是一片题海：<router-link to="/questions"
          >题库</router-link
        >、<router-link to="/lists">题单</router-link>和<router-link to="/notes"
          >笔记</router-link
        >都在这里。
      </p>
      <p>
        卡住的时候，讲给<span
          class="duck-word"
          tabindex="0"
          @mouseenter="duckTalk = true"
          @mouseleave="duckTalk = false"
          @focus="duckTalk = true"
          @blur="duckTalk = false"
          >鸭鸭</span
        >听。
      </p>
      <div class="cta">
        <router-link class="pill" to="/questions">
          开始做题 <span aria-hidden="true">→</span>
        </router-link>
        <router-link v-if="guest" class="link" to="/user/login">
          已有账号，登录
        </router-link>
      </div>
    </section>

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
import { computed, onMounted, ref } from "vue";
import { useStore } from "vuex";

import { isGuestUser } from "@/access/welcome";
import SeaScene from "@/components/brand/SeaScene.vue";
import CompanionAvatar from "@/components/companion/CompanionAvatar.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import { useTheme } from "@/composables/useTheme";
import { QuestionControllerService } from "../../../generated";

/**
 * 介绍页：没登录的人打开首页时看到（见 access/welcome.ts），登录了的人从页脚「关于」进来。
 * 一片海铺满窗口，中间一句话，四个角放品牌、入口、备案号和题目数。
 */
const store = useStore();
const { isDark, toggleTheme } = useTheme();
const guest = computed(() => isGuestUser(store.state.user.loginUser));

const statementRef = ref<HTMLElement | null>(null);
const duckTalk = ref(false);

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

/* ===== 中间一句话：底边贴在海平线（屏幕高度的 62%，见 seaScene.ts 的 HORIZON）上方 ===== */
.statement {
  position: fixed;
  z-index: 1;
  left: 50%;
  bottom: calc(38% + 64px);
  width: min(1000px, calc(100vw - 80px));
  transform: translateX(-50%);
  text-align: center;
}

.statement p {
  margin: 0;
  font-size: clamp(22px, 2.15vw, 34px);
  font-weight: 500;
  line-height: 1.6;
  letter-spacing: 0.01em;
  text-shadow: 0 0 14px var(--halo), 0 0 3px var(--halo);
  text-wrap: balance; /* 折行时各行差不多长，不会剩一两个字 */
}

.statement .mono {
  font-family: var(--font-mono);
  font-weight: 600;
  letter-spacing: -0.01em;
}

.statement p a,
.duck-word {
  color: inherit;
  text-decoration: underline dotted 1.5px;
  text-underline-offset: 7px;
}

.statement p a:hover,
.duck-word:hover,
.duck-word:focus-visible {
  outline: none;
  text-decoration-style: solid;
}

.duck-word {
  cursor: default;
}

.cta {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 22px;
  margin-top: 34px;
  font-size: 14px;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 20px;
  border: 1px solid var(--ink);
  border-radius: var(--radius-pill);
  color: var(--ink);
  font-weight: 600;
  text-decoration: none;
  transition: background-color var(--motion-fast) ease,
    color var(--motion-fast) ease;
}

.pill:hover {
  background: var(--ink);
  color: var(--halo);
}

@media (prefers-reduced-motion: reduce) {
  .cursor {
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

  .statement {
    width: calc(100vw - 40px);
  }

  .cta {
    flex-wrap: wrap;
    gap: 14px 22px;
  }
}
</style>
