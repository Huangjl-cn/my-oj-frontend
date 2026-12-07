<template>
  <Teleport to="body">
    <Transition name="limit-dialog" appear>
      <div v-if="visible" class="dialog-backdrop" @click.self="close">
        <section
          class="limit-dialog"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
        >
          <header class="dialog-header">
            <h2 :id="titleId">{{ limit ? "修改单独限额" : "添加单独限额" }}</h2>
            <button
              class="icon-btn"
              type="button"
              aria-label="关闭"
              @click="close"
            >
              <AppIcon name="close" :size="18" />
            </button>
          </header>

          <form class="limit-form" @submit.prevent="submit">
            <div class="field">
              <span class="field-label">用户</span>
              <div v-if="person" class="person">
                <UserAvatar
                  :avatar="person.avatar"
                  :name="person.name"
                  :size="32"
                />
                <span class="person-text">
                  <strong>{{ person.name || "未设置昵称" }}</strong>
                  <span>@{{ person.account || "--" }}</span>
                </span>
                <button
                  v-if="!limit"
                  class="btn sm"
                  type="button"
                  @click="changePerson"
                >
                  换一个
                </button>
              </div>
              <template v-else>
                <UiInput
                  ref="searchRef"
                  v-model="keyword"
                  icon="search"
                  placeholder="账号或昵称"
                  aria-label="找用户"
                  autocomplete="off"
                  clearable
                />
                <div v-if="keyword.trim()" class="results">
                  <button
                    v-for="user in results"
                    :key="String(user.id)"
                    class="result"
                    type="button"
                    @click="pick(user)"
                  >
                    <UserAvatar
                      :avatar="user.userAvatar"
                      :name="user.userName"
                      :size="26"
                    />
                    <span class="result-name">
                      {{ user.userName || "未设置昵称" }}
                    </span>
                    <span class="result-account">@{{ user.userAccount }}</span>
                  </button>
                  <p v-if="!results.length" class="results-state">
                    {{ searching ? "找人中…" : "没找到" }}
                  </p>
                </div>
              </template>
            </div>

            <div class="limit-fields">
              <label class="field">
                <span class="field-label">单张图片</span>
                <UiNumberInput
                  v-model="form.maxMb"
                  optional
                  :min="0.1"
                  :max="HARD_MAX_MB"
                  :step="0.5"
                  unit="MB"
                  :placeholder="placeholderOf(defaultForm.maxMb)"
                  aria-label="单张图片上限"
                  @clear="form.maxMb = undefined"
                />
              </label>
              <label class="field">
                <span class="field-label">单张 GIF</span>
                <UiNumberInput
                  v-model="form.gifMaxMb"
                  optional
                  :min="0.1"
                  :max="HARD_MAX_MB"
                  :step="0.5"
                  unit="MB"
                  :placeholder="placeholderOf(defaultForm.gifMaxMb)"
                  aria-label="单张 GIF 上限"
                  @clear="form.gifMaxMb = undefined"
                />
              </label>
              <label class="field">
                <span class="field-label">每天</span>
                <UiNumberInput
                  v-model="form.dailyCount"
                  optional
                  :min="0"
                  :max="10000"
                  integer
                  unit="张"
                  :placeholder="placeholderOf(defaultForm.dailyCount)"
                  aria-label="每天上传张数"
                  @clear="form.dailyCount = undefined"
                />
              </label>
              <label class="field">
                <span class="field-label">空间</span>
                <UiNumberInput
                  v-model="form.quotaMb"
                  optional
                  :min="0"
                  :max="102400"
                  integer
                  unit="MB"
                  :placeholder="placeholderOf(defaultForm.quotaMb)"
                  aria-label="图片空间"
                  @clear="form.quotaMb = undefined"
                />
              </label>
            </div>

            <p v-if="error" class="form-error">{{ error }}</p>

            <footer class="dialog-actions">
              <button class="btn sm" type="button" @click="close">取消</button>
              <button
                class="btn primary sm"
                type="submit"
                :disabled="!person || submitting || (!limit && isEmpty)"
              >
                {{ submitting ? "保存中" : "保存" }}
              </button>
            </footer>
          </form>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import {
  computed,
  defineEmits,
  defineProps,
  nextTick,
  onBeforeUnmount,
  PropType,
  reactive,
  ref,
  watch,
} from "vue";

import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiNumberInput from "@/components/ui/UiNumberInput.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import ACCESS_ENUM from "@/access/accessEnum";
import {
  HARD_MAX_BYTES,
  LimitForm,
  formToLimits,
  limitsToForm,
  saveUserLimit,
} from "@/services/image";
import { UserControllerService } from "../../../generated";
import type {
  AdminUserVO,
  ImageLimits,
  UserImageLimitVO,
} from "../../../generated";

/**
 * 给某个人单独设上传限额：添加时先找人（账号或昵称），再填四项；空着的项用默认限额
 */
const props = defineProps({
  visible: { type: Boolean, default: false },
  /** 修改时传这个人现在的单独限额；添加时为 null */
  limit: {
    type: Object as PropType<UserImageLimitVO | null>,
    default: null,
  },
  /** 默认限额，空着的输入框里显示它 */
  defaults: { type: Object as PropType<ImageLimits | null>, default: null },
  /** 已经单独设了的人：添加时选到他们，就带出原来的值 */
  existing: {
    type: Array as PropType<UserImageLimitVO[]>,
    default: () => [],
  },
});

const emit = defineEmits<{
  (event: "update:visible", value: boolean): void;
  (event: "saved"): void;
}>();

const HARD_MAX_MB = HARD_MAX_BYTES / (1024 * 1024);
/** 找人时最多列几个 */
const RESULT_LIMIT = 6;
const SEARCH_DELAY = 300;

const titleId = `limit-dialog-${Math.random().toString(36).slice(2, 8)}`;

interface Person {
  id: UserImageLimitVO["userId"];
  name?: string;
  account?: string;
  avatar?: string;
}

const person = ref<Person | null>(null);
const form = reactive<LimitForm>({});
const error = ref("");
const submitting = ref(false);

const defaultForm = computed(() => limitsToForm(props.defaults));
const placeholderOf = (value?: number) =>
  value == null ? "默认" : `默认 ${value}`;
const isEmpty = computed(() =>
  Object.values(formToLimits(form)).every((value) => value == null)
);

const fill = (values: LimitForm) => {
  form.maxMb = values.maxMb;
  form.gifMaxMb = values.gifMaxMb;
  form.dailyCount = values.dailyCount;
  form.quotaMb = values.quotaMb;
};

// ===== 找人：账号、昵称各查一次，合起来去重；管理员本来就不受限，不列 =====
const keyword = ref("");
const results = ref<AdminUserVO[]>([]);
const searching = ref(false);
const searchRef = ref<InstanceType<typeof UiInput> | null>(null);
let searchTimer: ReturnType<typeof setTimeout> | undefined;
let searchSeq = 0;

const search = async (text: string) => {
  const seq = ++searchSeq;
  searching.value = true;
  try {
    const query = { current: 1, pageSize: RESULT_LIMIT };
    const pages = await Promise.all([
      UserControllerService.listUserByPage({ ...query, userAccount: text }),
      UserControllerService.listUserByPage({ ...query, userName: text }),
    ]);
    if (seq !== searchSeq) return;
    const seen = new Set<string>();
    results.value = pages
      .flatMap((page) => (page.code === 0 ? page.data?.records ?? [] : []))
      .filter((user) => {
        const id = String(user.id);
        if (user.userRole === ACCESS_ENUM.ADMIN || seen.has(id)) return false;
        seen.add(id);
        return true;
      })
      .slice(0, RESULT_LIMIT);
  } catch {
    if (seq === searchSeq) results.value = [];
  } finally {
    if (seq === searchSeq) searching.value = false;
  }
};

watch(keyword, (value) => {
  clearTimeout(searchTimer);
  const text = value.trim();
  results.value = [];
  if (!text) {
    searchSeq++;
    searching.value = false;
    return;
  }
  searching.value = true;
  searchTimer = setTimeout(() => void search(text), SEARCH_DELAY);
});

const pick = (user: AdminUserVO) => {
  person.value = {
    id: user.id,
    name: user.userName,
    account: user.userAccount,
    avatar: user.userAvatar,
  };
  const known = props.existing.find(
    (item) => String(item.userId) === String(user.id)
  );
  fill(limitsToForm(known));
};

const changePerson = async () => {
  person.value = null;
  keyword.value = "";
  fill({});
  await nextTick();
  searchRef.value?.focus();
};

// ===== 打开、关闭、保存 =====
const close = () => {
  if (!submitting.value) emit("update:visible", false);
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "Escape") close();
};

watch(
  () => props.visible,
  async (visible) => {
    if (!visible) {
      document.removeEventListener("keydown", onKeydown);
      clearTimeout(searchTimer);
      return;
    }
    document.addEventListener("keydown", onKeydown);
    error.value = "";
    keyword.value = "";
    results.value = [];
    const limit = props.limit;
    person.value = limit
      ? {
          id: limit.userId,
          name: limit.userName,
          account: limit.userAccount,
          avatar: limit.userAvatar,
        }
      : null;
    fill(limitsToForm(limit));
    if (!limit) {
      await nextTick();
      searchRef.value?.focus();
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKeydown);
  clearTimeout(searchTimer);
});

const submit = async () => {
  if (!person.value || submitting.value) return;
  submitting.value = true;
  error.value = "";
  try {
    await saveUserLimit({ userId: person.value.id, ...formToLimits(form) });
    emit("saved");
    submitting.value = false;
    close();
  } catch (saveError) {
    error.value = saveError instanceof Error ? saveError.message : "保存失败";
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: center;
  padding: 20px;
  overflow: auto;
  background: rgba(9, 9, 11, 0.42);
  backdrop-filter: blur(4px);
}

.limit-dialog {
  width: min(480px, 100%);
  display: flex;
  flex-direction: column;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-float);
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 14px 6px 24px;
}

.dialog-header h2 {
  margin: 0;
  color: var(--ink);
  font-size: 19px;
  font-weight: 700;
}

.limit-form {
  display: grid;
  gap: 18px;
  padding: 10px 24px 22px;
}

/* ===== 选中的人 ===== */
.person {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 40px;
}

.person-text {
  flex: 1;
  min-width: 0;
  display: grid;
  line-height: 1.35;
}

.person-text strong {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.person-text span {
  overflow: hidden;
  color: var(--muted);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ===== 找人的结果 ===== */
.results {
  display: grid;
  gap: 2px;
  margin-top: 6px;
}

.result {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  height: 40px;
  padding: 0 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--body);
  font: inherit;
  font-size: 13.5px;
  text-align: left;
  cursor: pointer;
}

.result:hover,
.result:focus-visible {
  background: var(--fill);
}

.result-name {
  overflow: hidden;
  color: var(--ink);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.result-account {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--faint);
  font-size: 12.5px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.results-state {
  margin: 0;
  padding: 10px;
  color: var(--muted);
  font-size: 13px;
}

/* ===== 四项限额 ===== */
.limit-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 18px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}

.limit-dialog-enter-active,
.limit-dialog-leave-active {
  transition: opacity 180ms ease;
}

.limit-dialog-enter-active .limit-dialog,
.limit-dialog-leave-active .limit-dialog {
  transition: transform var(--motion-standard) var(--ease-out);
}

.limit-dialog-enter-from,
.limit-dialog-leave-to {
  opacity: 0;
}

.limit-dialog-enter-from .limit-dialog,
.limit-dialog-leave-to .limit-dialog {
  transform: translateY(8px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .limit-dialog-enter-from .limit-dialog,
  .limit-dialog-leave-to .limit-dialog {
    transform: none;
  }
}

@media (max-width: 480px) {
  .limit-fields {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
