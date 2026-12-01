<template>
  <article :class="['message', message.role, `type-${message.type}`]">
    <template v-if="message.role === 'user'">
      <figure v-if="message.quote" class="user-quote">
        <figcaption>{{ quoteLines }}</figcaption>
        <pre>{{ message.quote.code }}</pre>
      </figure>
      <p class="user-text">{{ message.content }}</p>
    </template>

    <details v-else-if="message.type === 'compaction'" class="compaction">
      <summary>压缩了之前的对话（点开看摘要）</summary>
      <MdViewer :value="message.content" />
    </details>

    <template v-else>
      <div v-if="badge" class="message-badge">{{ badge }}</div>
      <div v-if="thinkingText" class="thinking">
        <button
          class="thinking-toggle"
          type="button"
          :aria-expanded="!thinkingCollapsed"
          @click="emit('toggle-thinking')"
        >
          <AppIcon
            name="chevron-down"
            :size="12"
            :class="['thinking-chevron', { closed: thinkingCollapsed }]"
          />
          {{ thinkingTitle }}
        </button>
        <!-- 用 v-text：pre-wrap 下模板里的换行缩进会变成多出来的空格 -->
        <p
          v-if="!thinkingCollapsed"
          class="thinking-text"
          v-text="thinkingText"
        ></p>
      </div>
      <div class="assistant-text">
        <MdViewer v-if="text" :value="text" />
        <span v-else-if="streaming" class="typing" aria-label="正在输入">
          <i></i><i></i><i></i>
        </span>
      </div>
      <CodeEditCard
        v-if="message.codeEdits && !streaming"
        :proposal="message.codeEdits"
        :status="codeEditStatus"
        @accept="emit('code-accept')"
        @reject="emit('code-reject')"
        @compare="emit('code-compare')"
      />
      <ul v-if="noteProposals.length" class="note-cards">
        <li v-for="(item, index) in noteProposals" :key="index">
          <NoteEditCard
            v-if="item"
            :proposal="item"
            :state="noteState(index, item)"
            @accept="emit('note-accept', index, item)"
            @reject="emit('note-reject', index)"
            @open="emit('note-preview', index, item)"
          />
        </li>
      </ul>
      <div v-if="levelSuggestion && !streaming" class="level-suggestion">
        <span>{{ suggestionText }}</span>
        <button
          class="btn sm primary"
          type="button"
          :disabled="followDisabled"
          @click="emit('follow-level')"
        >
          {{ followText }}
        </button>
      </div>
      <SaveToNoteMenu
        v-if="canSaveToNote && questionId != null"
        :content="message.content"
        :question-id="questionId"
      />
    </template>
  </article>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  defineEmits,
  defineProps,
  withDefaults,
} from "vue";

import CodeEditCard from "@/components/companion/CodeEditCard.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import NoteEditCard from "@/components/companion/NoteEditCard.vue";
import SaveToNoteMenu from "@/components/companion/SaveToNoteMenu.vue";
import { COMPANION_MOOD_LABELS } from "@/constants/companionMoods";
import { CodeEditStatus } from "@/services/codeEditProposal";
import { ApiId } from "@/services/apiId";
import {
  CompanionMessage,
  HintStep,
  LevelSuggestion,
} from "@/services/companion";
import {
  NoteCardState,
  NoteProposal,
  normalizeNoteProposals,
} from "@/services/companionNotes";

const MdViewer = defineAsyncComponent(
  () => import("@/components/editor/MdViewer.vue")
);

const props = withDefaults(
  defineProps<{
    message: CompanionMessage;
    /** 各档位的名字，下标即档位 */
    hintSteps?: HintStep[];
    /** 流式回答中的这一条 */
    streaming?: boolean;
    streamingText?: string;
    thinking?: string;
    /** 流式中的这一条思考了多久（正文开始后才有） */
    thinkingMs?: number | null;
    /** 思考过程收起了（状态记在 useCompanion 里，组件重建也不丢） */
    thinkingCollapsed?: boolean;
    /** 本题 id：有了才显示「存进笔记」 */
    questionId?: ApiId | null;
    /** 代码修改现在的状态（随编辑器里的代码变） */
    codeEditStatus?: CodeEditStatus;
    /** 笔记卡片点过接受后才知道的状态（正在存、对不上、已删），key 是下标 */
    noteStates?: Record<number, NoteCardState>;
    /** 要的超出了当前档位：回答下面放「调到这一档」 */
    levelSuggestion?: LevelSuggestion | null;
    followDisabled?: boolean;
  }>(),
  {
    levelSuggestion: null,
    followDisabled: false,
    questionId: null,
    codeEditStatus: "pending",
    noteStates: () => ({}),
    hintSteps: () => [],
    streaming: false,
    streamingText: "",
    thinking: "",
    thinkingMs: null,
    thinkingCollapsed: false,
  }
);

const emit = defineEmits<{
  (event: "code-accept"): void;
  (event: "code-reject"): void;
  (event: "code-compare"): void;
  (event: "note-accept", index: number, proposal: NoteProposal): void;
  (event: "note-reject", index: number): void;
  (event: "note-preview", index: number, proposal: NoteProposal): void;
  (event: "follow-level"): void;
  (event: "toggle-thinking"): void;
}>();

/** 下标和后端一致（应用时按下标找），解析不了的是 null，不显示 */
const noteProposals = computed(() =>
  normalizeNoteProposals(props.message.noteEdits)
);

/** 已经保存的聊天、提示、看答案回答可以存进笔记（流式中的、提交反应、整理笔记不行） */
const canSaveToNote = computed(
  () =>
    !props.streaming &&
    /^\d+$/.test(String(props.message.id)) &&
    ["chat", "hint", "solution"].includes(props.message.type) &&
    !!props.message.content.trim()
);

const thinkingText = computed(() =>
  (props.streaming ? props.thinking : props.message.thinking ?? "").trim()
);

const thinkingTitle = computed(() => {
  if (props.streaming && !props.streamingText) return "思考中…";
  const ms = props.streaming ? props.thinkingMs : props.message.thinkingMs;
  return ms ? `思考了 ${Math.max(1, Math.round(ms / 1000))} 秒` : "思考过程";
});

const text = computed(() =>
  props.streaming ? props.streamingText : props.message.content
);

const stepTitle = (level?: number | null) =>
  level == null ? "" : props.hintSteps[level]?.title ?? "";

const quoteLines = computed(() => {
  const quote = props.message.quote;
  if (!quote) return "";
  return quote.startLine === quote.endLine
    ? `第 ${quote.startLine} 行`
    : `第 ${quote.startLine}–${quote.endLine} 行`;
});

const badge = computed(() => {
  const { type, mood } = props.message;
  if (type === "reaction") {
    return mood ? `提交后 · ${COMPANION_MOOD_LABELS[mood] ?? ""}` : "提交后";
  }
  if (type === "hint") {
    const title = stepTitle(props.message.hintLevel);
    return title ? `提示 · ${title}` : "提示";
  }
  if (type === "solution") {
    return stepTitle(props.hintSteps.length - 1) || "看答案";
  }
  return "";
});

const suggestionText = computed(() => {
  const suggestion = props.levelSuggestion;
  if (!suggestion) return "";
  return suggestion.reason
    ? `${suggestion.reason}要到「${suggestion.title}」`
    : `要到「${suggestion.title}」`;
});

/** 建议看答案时按钮就是「看答案」（先确认），否则调档 */
const followText = computed(() => {
  const suggestion = props.levelSuggestion;
  if (!suggestion) return "";
  return suggestion.level >= props.hintSteps.length - 1
    ? suggestion.title
    : `调到${suggestion.title}`;
});

/** 消息上记的（已接受、已拒绝）优先，其次是点接受后才知道的 */
const noteState = (index: number, proposal: NoteProposal): NoteCardState => {
  if (proposal.applied) return "applied";
  if (proposal.rejected) return "rejected";
  return props.noteStates[index] ?? "pending";
};
</script>

<style scoped>
.message {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}

.message.user {
  align-items: flex-end;
}

.user-text {
  max-width: 88%;
  margin: 0;
  padding: 9px 15px;
  color: var(--on-primary);
  background: var(--primary);
  border-radius: 18px;
  font-size: 14px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.user-quote {
  width: 88%;
  margin: 0;
  overflow: hidden;
  background: var(--code-surface);
  border-radius: 12px;
}

.user-quote figcaption {
  padding: 6px 12px 0;
  color: var(--faint);
  font-size: 11.5px;
}

.user-quote pre {
  max-height: 140px;
  margin: 0;
  padding: 2px 12px 8px;
  overflow: auto;
  color: var(--code-ink);
  font: 12.5px/1.6 var(--font-mono);
}

/*
 * 陪练的回答不套外框：文字直接排在面板上，代码块、表格各自是一块，
 * 太宽时只有这一块左右滑动，不会带着整条回答一起滑
 */
.assistant-text {
  min-width: 0;
  max-width: 100%;
  color: var(--body);
}

.assistant-text :deep(.bytemd-viewer),
.assistant-text :deep(.markdown-body) {
  min-width: 0;
  max-width: 100%;
  background: transparent;
  font-size: 14px !important;
  line-height: 1.75 !important;
  overflow-wrap: anywhere;
}

.assistant-text :deep(.markdown-body > :first-child) {
  margin-top: 0 !important;
}

.assistant-text :deep(.markdown-body > :last-child) {
  margin-bottom: 0 !important;
}

.assistant-text :deep(.markdown-body p),
.assistant-text :deep(.markdown-body ul),
.assistant-text :deep(.markdown-body ol) {
  margin: 0 0 10px !important;
}

.assistant-text :deep(.markdown-body h1),
.assistant-text :deep(.markdown-body h2),
.assistant-text :deep(.markdown-body h3),
.assistant-text :deep(.markdown-body h4) {
  margin: 16px 0 8px !important;
  padding: 0 !important;
  border: none !important;
  font-size: 14.5px !important;
}

.assistant-text :deep(.markdown-code-block) {
  margin: 10px 0 12px;
}

.assistant-text :deep(.markdown-body pre) {
  max-width: 100%;
  overflow-x: auto !important;
  padding: 12px 14px !important;
  border-radius: 12px !important;
  font-size: 12.5px;
}

.assistant-text :deep(.markdown-body pre code) {
  white-space: pre !important;
  overflow-wrap: normal;
  font-size: 12.5px !important;
}

/* 表格：自己一块，超宽时这一块左右滑动 */
.assistant-text :deep(.markdown-body table) {
  display: block;
  width: max-content;
  max-width: 100%;
  margin: 10px 0 12px !important;
  overflow-x: auto;
  border: 1px solid var(--line) !important;
  border-radius: 12px;
  border-collapse: separate !important;
  border-spacing: 0;
  font-size: 13px;
  overflow-wrap: normal;
}

.assistant-text :deep(.markdown-body table th),
.assistant-text :deep(.markdown-body table td) {
  border: none !important;
  border-bottom: 1px solid var(--line) !important;
  padding: 7px 12px !important;
  white-space: nowrap;
}

.assistant-text :deep(.markdown-body table tr:last-child td) {
  border-bottom: none !important;
}

.assistant-text :deep(.markdown-body table tr) {
  background: transparent !important;
  border: none !important;
}

.assistant-text :deep(.markdown-body blockquote) {
  margin: 10px 0 !important;
  padding: 2px 0 2px 12px !important;
  border-left: 2px solid var(--line-strong) !important;
  color: var(--muted) !important;
}

.message-badge {
  align-self: flex-start;
  color: var(--faint);
  font-size: 12px;
}

/* 思考过程：浅灰色，直接展开在回答上面，可以收起 */
.thinking {
  display: grid;
  gap: 6px;
  min-width: 0;
  font-size: 12.5px;
}

.thinking-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  justify-self: start;
  padding: 0;
  color: var(--muted);
  background: none;
  border: none;
  font: inherit;
  cursor: pointer;
}

.thinking-toggle:hover {
  color: var(--ink);
}

.thinking-chevron {
  transition: transform var(--motion-fast) var(--ease-out);
}

.thinking-chevron.closed {
  transform: rotate(-90deg);
}

.thinking-text {
  margin: 0;
  padding: 0 0 0 12px;
  color: var(--muted);
  border-left: 2px solid var(--line);
  font-size: 12.5px;
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.level-suggestion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  max-width: 100%;
  margin-top: 8px;
  padding: 7px 8px 7px 12px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-md);
  color: var(--muted);
  font-size: 12.5px;
}

.level-suggestion .btn {
  flex: none;
}

.note-cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  margin: 2px 0 0;
  padding: 0;
  list-style: none;
}

.compaction summary {
  color: var(--muted);
  font-size: 12.5px;
  cursor: pointer;
}

.compaction :deep(.markdown-body) {
  margin-top: 6px;
  padding: 10px 12px;
  font-size: 12.5px;
  background: var(--fill);
  border-radius: 12px;
}

.typing {
  display: inline-flex;
  gap: 4px;
  padding: 6px 0;
}

.typing i {
  width: 6px;
  height: 6px;
  background: var(--faint);
  border-radius: 50%;
  animation: typing-dot 1.2s ease-in-out infinite;
}

.typing i:nth-child(2) {
  animation-delay: 0.15s;
}

.typing i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes typing-dot {
  0%,
  100% {
    opacity: 0.3;
    transform: translateY(0);
  }
  50% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .typing i {
    animation: none;
  }
}
</style>
