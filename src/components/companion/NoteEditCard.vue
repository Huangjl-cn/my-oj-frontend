<template>
  <section :class="['note-card', state]" aria-label="笔记提议">
    <div class="card-head">
      <button
        class="card-toggle"
        type="button"
        :aria-expanded="canExpand ? expanded : undefined"
        @click="toggle"
      >
        <span class="card-icon" aria-hidden="true">
          <AppIcon
            :name="state === 'applied' ? 'check' : 'notebook'"
            :size="15"
          />
        </span>
        <span class="card-title">{{ title }}</span>
        <span v-if="proposal.diff" class="card-stats num">
          <span class="added">+{{ proposal.diff.added }}</span>
          <span class="removed">−{{ proposal.diff.removed }}</span>
        </span>
        <AppIcon
          v-if="canExpand"
          name="chevron-down"
          :size="14"
          :class="['chevron', { open: expanded }]"
        />
      </button>
      <template v-if="state === 'applied'">
        <span class="card-state done">已存进笔记</span>
        <router-link v-if="noteLink" class="card-link" :to="noteLink">
          打开
        </router-link>
      </template>
      <span v-else-if="stateText" class="card-state">{{ stateText }}</span>
    </div>

    <p v-if="proposal.reason" class="card-reason">{{ proposal.reason }}</p>

    <div v-if="expanded && canExpand && proposal.diff" class="card-diff">
      <DiffLines :diff="proposal.diff" />
    </div>

    <div v-if="showActions" class="card-actions">
      <button class="card-more" type="button" @click="emit('open')">
        看全文
      </button>
      <span v-if="state !== 'rejected'" class="actions-end">
        <button
          class="btn xs"
          type="button"
          :disabled="state === 'busy'"
          @click="emit('reject')"
        >
          拒绝
        </button>
        <button
          class="btn xs primary"
          type="button"
          :disabled="state === 'busy'"
          @click="emit('accept')"
        >
          {{ state === "busy" ? "正在存…" : "接受" }}
        </button>
      </span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, defineEmits, defineProps, ref, withDefaults } from "vue";

import DiffLines from "@/components/companion/DiffLines.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import {
  describeNoteProposal,
  NoteCardState,
  NoteProposal,
} from "@/services/companionNotes";

/**
 * 聊天里的一条笔记提议：标题、加减几行、理由，展开看逐行改动，「看全文」打开预览。
 * 紫色是笔记的颜色（和图标栏一致）。
 */
const props = withDefaults(
  defineProps<{
    proposal: NoteProposal;
    state?: NoteCardState;
  }>(),
  { state: "pending" }
);

const emit = defineEmits<{
  (event: "accept"): void;
  (event: "reject"): void;
  (event: "open"): void;
}>();

const expanded = ref(false);

const title = computed(() => describeNoteProposal(props.proposal));

const canExpand = computed(() => !!props.proposal.diff?.lines.length);

/** 没有逐行改动（旧消息）时点标题直接看全文 */
const toggle = () => {
  if (canExpand.value) expanded.value = !expanded.value;
  else emit("open");
};

const STATE_TEXT: Partial<Record<NoteCardState, string>> = {
  rejected: "已拒绝",
  stale: "笔记已变，改不上了",
  missing: "笔记已删除",
};

const stateText = computed(() => STATE_TEXT[props.state] ?? "");

/** 拒绝过的只留「看全文」：在预览里还能改成接受 */
const showActions = computed(
  () =>
    props.state === "pending" ||
    props.state === "busy" ||
    props.state === "rejected"
);

const noteLink = computed(() =>
  props.proposal.noteId
    ? { path: "/notes", query: { id: props.proposal.noteId } }
    : null
);
</script>

<style scoped>
.note-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  max-width: 100%;
  gap: 8px;
  padding: 8px 10px 10px;
  border: 1px solid color-mix(in srgb, var(--tint-violet) 28%, var(--line));
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--tint-violet) 4%, var(--panel));
}

.note-card.applied,
.note-card.rejected,
.note-card.stale,
.note-card.missing {
  border-color: var(--line);
  background: var(--panel);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.card-toggle {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px 2px 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.card-icon {
  width: 26px;
  height: 26px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--tint-violet) 14%, var(--panel));
  color: var(--tint-violet);
}

.note-card.applied .card-icon {
  background: var(--fill);
  color: var(--success);
}

.note-card.rejected .card-icon,
.note-card.stale .card-icon,
.note-card.missing .card-icon {
  background: var(--fill);
  color: var(--muted);
}

.card-title {
  overflow: hidden;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.note-card.rejected .card-title,
.note-card.stale .card-title,
.note-card.missing .card-title {
  color: var(--muted);
}

.card-stats {
  display: inline-flex;
  gap: 6px;
  flex: none;
  font-family: var(--font-mono);
  font-size: 12px;
}

.added {
  color: var(--success);
}

.removed {
  color: var(--danger);
}

.chevron {
  flex: none;
  color: var(--faint);
  transition: transform var(--motion-fast) var(--ease-out);
}

.chevron.open {
  transform: rotate(180deg);
}

.card-state {
  flex: none;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}

.card-state.done {
  color: var(--success);
}

.card-link {
  flex: none;
  color: var(--tint-violet);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
}

.card-link:hover {
  text-decoration: underline;
}

.card-reason {
  margin: 0;
  padding: 0 2px;
  color: var(--body);
  font-size: 12.5px;
  line-height: 1.6;
}

.card-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.actions-end {
  display: flex;
  gap: 6px;
}

.card-more {
  padding: 0 2px;
  border: none;
  background: none;
  color: var(--tint-violet);
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.card-more:hover {
  text-decoration: underline;
}

.btn.xs {
  height: 28px;
  padding: 0 14px;
  font-size: 12.5px;
}
</style>
