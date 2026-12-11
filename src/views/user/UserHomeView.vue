<template>
  <div class="page">
    <p v-if="error" class="panel load-error" role="alert">
      {{ error }}
      <button type="button" @click="load">重试</button>
    </p>
    <section v-else-if="home?.banned" class="panel gone">
      <AppIcon name="ban" :size="22" />
      账号已封禁
    </section>
    <p v-else-if="!home" class="panel loading-note">加载中…</p>

    <div v-else-if="card" class="home-grid">
      <aside class="side">
        <section class="panel identity">
          <UserAvatar
            :avatar="card.userAvatar"
            :name="card.userName"
            :size="88"
            zoomable
          />
          <h1 :title="displayName">{{ displayName }}</h1>
          <p class="tags">
            <span v-if="card.remark" class="sub">{{ card.userName }}</span>
            <span v-if="card.self" class="chip">你自己</span>
            <span v-else-if="card.friend" class="chip">好友</span>
            <span v-if="card.userRole === 'admin'" class="chip">管理员</span>
            <span v-if="card.blocked" class="chip danger">已拉黑</span>
            <PresenceText v-if="!card.self" :user-id="card.id" />
          </p>
          <p class="bio">{{ card.userProfile || "还没有写简介" }}</p>
          <p v-if="joined" class="joined">
            <AppIcon name="clock" :size="14" />
            {{ joined }} 加入
          </p>

          <div class="actions">
            <router-link v-if="card.self" class="btn sm" to="/profile">
              <AppIcon name="edit" :size="15" />
              编辑资料
            </router-link>
            <template v-else-if="card.blocked">
              <button
                class="btn sm"
                type="button"
                :disabled="busy"
                @click="run(() => friends.unblock(userId))"
              >
                移出黑名单
              </button>
            </template>
            <template v-else>
              <button
                :class="['btn', 'sm', { primary: card.friend }]"
                type="button"
                @click="chat"
              >
                <AppIcon name="message" :size="15" />
                发消息
              </button>
              <button
                v-if="card.requestId"
                class="btn sm primary"
                type="button"
                :disabled="busy"
                @click="accept"
              >
                <AppIcon name="user-check" :size="15" />
                通过申请
              </button>
              <button
                v-else-if="!card.friend"
                class="btn sm"
                type="button"
                :disabled="busy || card.requestSent"
                @click="run(() => friends.addFriend(userId))"
              >
                <AppIcon
                  :name="card.requestSent ? 'check' : 'user-plus'"
                  :size="15"
                />
                {{ card.requestSent ? "已申请" : "加好友" }}
              </button>
            </template>
            <div v-if="!card.self" ref="menuRoot" class="menu-wrap">
              <button
                :class="['icon-btn', { on: menuOpen }]"
                type="button"
                data-tip="更多"
                aria-label="更多"
                :aria-expanded="menuOpen"
                @click="menuOpen = !menuOpen"
              >
                <AppIcon name="more" :size="18" />
              </button>
              <div v-if="menuOpen" class="menu" role="menu">
                <button
                  v-if="card.friend"
                  class="menu-item"
                  type="button"
                  role="menuitem"
                  @click="choose(openRemark)"
                >
                  <AppIcon name="edit" :size="16" />
                  改备注
                </button>
                <button
                  v-if="card.friend"
                  class="menu-item danger"
                  type="button"
                  role="menuitem"
                  @click="choose(() => (confirming = 'unfriend'))"
                >
                  <AppIcon name="user" :size="16" />
                  删除好友
                </button>
                <button
                  v-if="!card.blocked"
                  class="menu-item danger"
                  type="button"
                  role="menuitem"
                  @click="choose(() => (confirming = 'block'))"
                >
                  <AppIcon name="ban" :size="16" />
                  拉黑
                </button>
                <button
                  class="menu-item danger"
                  type="button"
                  role="menuitem"
                  @click="choose(reportUser)"
                >
                  <AppIcon name="flag" :size="16" />
                  举报
                </button>
              </div>
            </div>
          </div>
        </section>

        <section v-if="record" class="panel facts">
          <header>
            <h2>按难度</h2>
            <span class="num">
              <b>{{ record.solved.all }}</b> / {{ record.total.all }}
            </span>
          </header>
          <DifficultyBars :total="record.total" :solved="record.solved" />
          <template v-if="record.tags.length">
            <h2>擅长</h2>
            <div class="topic-tags">
              <span v-for="tag in record.tags" :key="tag.tag" class="topic">
                {{ tag.tag }} <b class="num">{{ tag.solved }}</b>
              </span>
            </div>
          </template>
          <template v-if="record.languages.length">
            <h2>语言</h2>
            <div class="languages">
              <div
                v-for="language in record.languages"
                :key="language.name"
                class="language"
              >
                <span>{{ language.name }}</span>
                <span class="num">{{ language.solved }} 题</span>
              </div>
            </div>
          </template>
        </section>
      </aside>

      <div class="main">
        <p v-if="card.self" class="self-note">
          <AppIcon name="eye" :size="15" />
          别人看到的就是这样{{
            home.recordPublic ? "" : "；你关了做题记录，别人只看到资料和出的题"
          }}
        </p>

        <div class="tiles">
          <div class="panel tile">
            <span>已通过</span>
            <b class="num">{{ card.solvedCount }}</b>
          </div>
          <template v-if="record">
            <div class="panel tile">
              <span>近一年活跃</span>
              <b class="num">{{ record.activeDays }}<small>天</small></b>
            </div>
            <div class="panel tile">
              <span>连续做题</span>
              <b class="num">{{ record.streak }}<small>天</small></b>
            </div>
          </template>
          <div class="panel tile">
            <span>出的题</span>
            <b class="num">{{ home.authoredCount }}</b>
          </div>
        </div>

        <SubmitCalendar
          v-if="record"
          :external="record.calendar"
          :weeks="calendarWeeks"
          :show-stats="false"
          fill
        />
        <p v-else class="panel hidden-note">
          <AppIcon name="lock" :size="16" />
          他没有公开做题记录
        </p>

        <section class="panel lists">
          <div class="list-head">
            <UiSegmented
              :model-value="tab"
              :options="tabOptions"
              label="看哪些题"
              @update:model-value="changeTab"
            />
            <UiSegmented
              v-if="tab === 'compare' && home.compare"
              :model-value="compareKind"
              :options="compareOptions"
              label="和我比"
              @update:model-value="changeCompare"
            />
          </div>

          <div v-if="tab === 'solved' && record" class="rows">
            <p v-if="!record.recentSolved.length" class="empty">
              还没有通过的题
            </p>
            <router-link
              v-for="item in record.recentSolved"
              :key="item.questionId"
              class="row"
              :to="`/problem/${item.questionId}`"
            >
              <span class="row-title">{{ item.title }}</span>
              <DifficultyLabel :difficulty="item.difficulty" />
              <span class="row-sub">{{ item.languageName }}</span>
              <span class="row-sub time">{{
                formatSolvedTime(item.solvedTime)
              }}</span>
            </router-link>
          </div>

          <div v-else class="rows">
            <p v-if="listLoading && !listRows.length" class="empty">加载中…</p>
            <p v-else-if="listError" class="empty">{{ listError }}</p>
            <p v-else-if="!listRows.length" class="empty">{{ emptyText }}</p>
            <router-link
              v-for="item in listRows"
              :key="item.id"
              class="row"
              :to="`/problem/${item.id}`"
            >
              <span class="row-title">{{ item.title }}</span>
              <DifficultyLabel :difficulty="item.difficulty" />
              <span class="row-sub num">{{ item.acceptance }}</span>
              <span :class="['status', item.status]">{{
                statusText(item.status)
              }}</span>
            </router-link>
          </div>

          <UiPagination
            v-if="tab !== 'solved' && listTotal > PAGE_SIZE"
            :current="listPage"
            :total="listTotal"
            :page-size="PAGE_SIZE"
            @change="changePage"
          />
        </section>
      </div>
    </div>

    <ConfirmDialog
      v-model:visible="remarkOpen"
      title="改备注"
      message="只有你能看到"
      icon="edit"
      confirm-text="保存"
      @confirm="saveRemark"
    >
      <UiInput
        v-model="remarkText"
        :placeholder="card?.userName || '备注'"
        aria-label="备注"
        @enter="saveRemark"
      />
    </ConfirmDialog>
    <ConfirmDialog
      :visible="confirming !== ''"
      :title="confirming === 'block' ? '拉黑' : '删除好友'"
      :message="
        confirming === 'block'
          ? `${displayName}加不了你，也发不了消息`
          : `和${displayName}不再是好友，聊天记录还在`
      "
      :confirm-text="confirming === 'block' ? '拉黑' : '删除'"
      tone="danger"
      :icon="confirming === 'block' ? 'ban' : undefined"
      @update:visible="(value) => !value && (confirming = '')"
      @confirm="confirm"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import { useRoute, useRouter } from "vue-router";

import PresenceText from "@/components/chat/PresenceText.vue";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import DifficultyLabel from "@/components/problem/DifficultyLabel.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiPagination from "@/components/ui/UiPagination.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import DifficultyBars from "@/components/user/DifficultyBars.vue";
import SubmitCalendar from "@/components/user/SubmitCalendar.vue";
import UserAvatar from "@/components/user/UserAvatar.vue";
import { useDismissable } from "@/composables/useDismissable";
import { useFriends } from "@/composables/useFriends";
import { useMyProgress } from "@/composables/useMyProgress";
import { openReport } from "@/composables/useReport";
import { formatAcceptanceRate } from "@/services/questionProgress";
import {
  CompareKind,
  formatSolvedTime,
  loadCompare,
  loadUserHome,
  UserHome,
} from "@/services/userHome";
import { Difficulty, getDifficulty } from "@/utils/difficulty";
import { QuestionControllerService } from "../../../generated";

/**
 * 个人主页 /u/:id：左边是人（资料、关系、按难度、擅长、语言），右边是做题（几个数、日历、
 * 最近通过 / 出的题 / 和我比）。他关了做题记录时只剩资料、通过数和出的题
 */
const PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const friends = useFriends();
const progress = useMyProgress();

const userId = computed(() => String(route.params.id ?? ""));
const home = shallowRef<UserHome | null>(null);
const error = ref("");

const card = computed(() => home.value?.card ?? null);
const record = computed(() => home.value?.record ?? null);
const displayName = computed(
  () => card.value?.remark || card.value?.userName || "未设置昵称"
);
const joined = computed(() => {
  const date = new Date(home.value?.createTime ?? "");
  return Number.isNaN(date.getTime())
    ? ""
    : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(date.getDate()).padStart(2, "0")}`;
});

const load = async () => {
  error.value = "";
  const id = userId.value;
  try {
    const value = await loadUserHome(id);
    if (id !== userId.value) return;
    home.value = value;
    pickTab();
    void loadList();
  } catch (cause) {
    if (id !== userId.value) return;
    const code = (cause as { code?: number }).code;
    error.value =
      code === 40400
        ? "账号不存在或已注销"
        : cause instanceof Error
        ? cause.message
        : "主页没加载出来";
  }
};

// ===== 关系：发消息、加好友、改备注、删好友、拉黑、举报 =====

const busy = ref(false);
const run = async (action: () => Promise<unknown>) => {
  busy.value = true;
  try {
    await action();
    await load();
  } finally {
    busy.value = false;
  }
};

const accept = () =>
  run(() => friends.answer(card.value?.requestId ?? "", true));

const chat = () =>
  router.push({ path: "/messages", query: { u: userId.value } });

const menuRoot = ref<HTMLElement | null>(null);
const menuOpen = ref(false);
useDismissable(menuRoot, menuOpen);
const choose = (action: () => unknown) => {
  menuOpen.value = false;
  void action();
};

const reportUser = () =>
  openReport({ kind: "user", userId: userId.value, name: displayName.value });

const remarkOpen = ref(false);
const remarkText = ref("");
const openRemark = () => {
  remarkText.value = card.value?.remark ?? "";
  remarkOpen.value = true;
};
const saveRemark = async () => {
  if (await friends.changeRemark(userId.value, remarkText.value)) {
    remarkOpen.value = false;
    await load();
  }
};

const confirming = ref<"" | "unfriend" | "block">("");
const confirm = async () => {
  const kind = confirming.value;
  confirming.value = "";
  if (kind === "unfriend") await run(() => friends.removeFriend(userId.value));
  else if (kind === "block") await run(() => friends.block(userId.value));
};

// ===== 下面的题：最近通过 / 出的题 / 和我比 =====

type Tab = "solved" | "questions" | "compare";

const tab = ref<Tab>("solved");
const compareKind = ref<CompareKind>("theirs");

const tabOptions = computed(() => {
  const options: { value: Tab; label: string }[] = [];
  if (record.value) options.push({ value: "solved", label: "最近通过" });
  options.push({
    value: "questions",
    label: `出的题 ${home.value?.authoredCount ?? 0}`,
  });
  if (home.value?.compare) options.push({ value: "compare", label: "和我比" });
  return options;
});

const compareOptions = computed(() => {
  const counts = home.value?.compare;
  return [
    { value: "both", label: `都通过 ${counts?.both ?? 0}` },
    { value: "theirs", label: `他过了你没过 ${counts?.theirs ?? 0}` },
    { value: "mine", label: `你过了他没过 ${counts?.mine ?? 0}` },
  ];
});

/** 地址里的 ?tab= 优先（看出题人时是 questions），不能看的换成第一栏 */
const pickTab = () => {
  const wanted = String(route.query.tab ?? "");
  const allowed = tabOptions.value.map((option) => option.value);
  tab.value = allowed.includes(wanted as Tab)
    ? (wanted as Tab)
    : allowed[0] ?? "questions";
};

type ListRow = {
  id: string;
  title: string;
  difficulty?: Difficulty;
  acceptance: string;
  /** 我的状态：passed / failed / judging / 空 */
  status: string;
};

const listRows = ref<ListRow[]>([]);
const listTotal = ref(0);
const listPage = ref(1);
const listLoading = ref(false);
const listError = ref("");
let listToken = 0;

const emptyText = computed(() => {
  if (tab.value === "questions") return "还没有出过题";
  if (compareKind.value === "both") return "还没有都通过的题";
  return compareKind.value === "theirs"
    ? "他通过的你都通过了"
    : "你通过的他都通过了";
});

const loadList = async () => {
  if (tab.value === "solved") return;
  const token = ++listToken;
  listLoading.value = true;
  listError.value = "";
  try {
    if (tab.value === "questions") {
      void progress.load();
      const response = await QuestionControllerService.listQuestionVoByPage({
        userId: Number(userId.value),
        current: listPage.value,
        pageSize: PAGE_SIZE,
        sortField: "createTime",
        sortOrder: "descend",
      });
      if (response.code !== 0) throw new Error(response.message || "");
      if (token !== listToken) return;
      listTotal.value = Number(response.data?.total) || 0;
      listRows.value = (response.data?.records ?? []).map((question) => ({
        id: String(question.id),
        title: question.title ?? "",
        difficulty: getDifficulty(question.tags),
        acceptance: formatAcceptanceRate(
          question.acceptedNum,
          question.submitNum
        ),
        status: progress.statusOf(question.id) ?? "",
      }));
    } else {
      const page = await loadCompare(
        userId.value,
        compareKind.value,
        listPage.value,
        PAGE_SIZE
      );
      if (token !== listToken) return;
      listTotal.value = page.total;
      listRows.value = page.records.map((question) => ({
        id: question.questionId,
        title: question.title,
        difficulty: question.difficulty,
        acceptance: formatAcceptanceRate(
          question.acceptedNum,
          question.submitNum
        ),
        status: question.myStatus,
      }));
    }
  } catch (cause) {
    if (token === listToken) {
      listError.value =
        cause instanceof Error && cause.message ? cause.message : "没加载出来";
      listRows.value = [];
    }
  } finally {
    if (token === listToken) listLoading.value = false;
  }
};

/** 出的题里，我的状态随进度加载完补上 */
watch(
  () => progress.progress.value,
  () => {
    if (tab.value !== "questions") return;
    listRows.value = listRows.value.map((row) => ({
      ...row,
      status: progress.statusOf(row.id) ?? "",
    }));
  }
);

const statusText = (status: string) =>
  ({ passed: "已通过", failed: "做过", judging: "判题中" }[status] ?? "");

const changeTab = (value: string) => {
  tab.value = value as Tab;
  listPage.value = 1;
  listRows.value = [];
  listTotal.value = 0;
  void router.replace({ query: { ...route.query, tab: value } });
  void loadList();
};

const changeCompare = (value: string) => {
  compareKind.value = value as CompareKind;
  listPage.value = 1;
  void loadList();
};

const changePage = (page: number) => {
  listPage.value = page;
  void loadList();
};

// 日历按页面宽度画：宽屏一整年，窄一点少画几周
const pickWeeks = () => {
  const width = window.innerWidth;
  if (width >= 1400) return 48;
  if (width >= 1100) return 36;
  if (width >= 800) return 24;
  return 14;
};
const calendarWeeks = ref(pickWeeks());
const onResize = () => (calendarWeeks.value = pickWeeks());

onMounted(() => {
  window.addEventListener("resize", onResize);
  void load();
});
onBeforeUnmount(() => window.removeEventListener("resize", onResize));

// 从一个人的主页点到另一个人的（卡片、链接）：同一个页面换数据。
// 离开主页时路由先变、页面后卸载，这时 id 是空的，不用再取
watch(userId, (id) => {
  if (!id) return;
  home.value = null;
  listRows.value = [];
  listPage.value = 1;
  void load();
});
</script>

<style scoped>
.home-grid {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  align-items: start;
  gap: var(--page-gap);
}

.side {
  position: sticky;
  top: 16px;
  display: grid;
  gap: var(--page-gap);
}

.identity {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 30px 24px 24px;
  text-align: center;
}

.identity h1 {
  max-width: 100%;
  margin: 14px 0 0;
  overflow: hidden;
  color: var(--ink);
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 6px;
  min-height: 22px;
  margin: 2px 0 0;
}

.sub {
  color: var(--muted);
  font-size: 13px;
}

.chip {
  padding: 1px 8px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--muted);
  font-size: 12px;
}

.chip.danger {
  background: color-mix(in srgb, var(--danger) 10%, transparent);
  color: var(--danger);
}

.bio {
  margin: 10px 0 0;
  color: var(--body);
  font-size: 13.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.joined {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 12px 0 0;
  color: var(--faint);
  font-size: 12.5px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
}

.actions .btn {
  text-decoration: none;
}

.menu-wrap {
  position: relative;
}

.menu {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  right: 0;
  min-width: 140px;
  display: grid;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  background: var(--panel);
  box-shadow: var(--shadow-float);
  text-align: left;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--body);
  font: inherit;
  font-size: 13.5px;
  cursor: pointer;
}

.menu-item:hover {
  background: var(--fill);
  color: var(--ink);
}

.menu-item.danger {
  color: var(--danger);
}

.facts {
  display: grid;
  gap: 12px;
  padding: 20px 22px 22px;
}

.facts header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.facts h2 {
  margin: 6px 0 0;
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}

.facts header h2 {
  margin: 0;
}

.facts header span {
  color: var(--faint);
  font-size: 13px;
}

.facts header b {
  color: var(--ink);
  font-size: 18px;
}

.topic-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.topic {
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: var(--fill);
  color: var(--body);
  font-size: 12.5px;
}

.topic b {
  margin-left: 2px;
  color: var(--ink);
}

.languages {
  display: grid;
  gap: 6px;
}

.language {
  display: flex;
  justify-content: space-between;
  color: var(--body);
  font-size: 13px;
}

.language .num {
  color: var(--muted);
}

.main {
  min-width: 0;
  display: grid;
  gap: var(--page-gap);
}

.self-note {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 16px;
  border-radius: var(--radius-md);
  background: var(--fill);
  color: var(--muted);
  font-size: 13px;
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: var(--page-gap);
}

.tile {
  display: grid;
  gap: 6px;
  padding: 16px 20px;
}

.tile span {
  color: var(--muted);
  font-size: 13px;
}

.tile b {
  color: var(--ink);
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.tile small {
  margin-left: 3px;
  color: var(--faint);
  font-size: 13px;
  font-weight: 500;
}

.hidden-note,
.gone,
.loading-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 0;
  padding: 36px 20px;
  color: var(--muted);
  font-size: 14px;
}

.lists {
  display: grid;
  gap: 12px;
  padding: 16px 18px 18px;
}

.list-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
}

.rows {
  display: grid;
}

.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 64px 80px 64px;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 10px;
  border-radius: var(--radius-sm);
  color: var(--body);
  text-decoration: none;
}

.row:hover {
  background: var(--fill);
}

.row-title {
  overflow: hidden;
  color: var(--ink);
  font-size: 14px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.row-sub {
  color: var(--muted);
  font-size: 12.5px;
}

.time {
  text-align: right;
}

.status {
  color: var(--muted);
  font-size: 12.5px;
  text-align: right;
}

.status.passed {
  color: var(--success);
}

.status.failed {
  color: var(--warning);
}

.empty {
  margin: 20px 0;
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

.load-error {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  padding: 16px 20px;
  color: var(--danger);
}

.load-error button {
  border: none;
  background: none;
  color: var(--ink);
  text-decoration: underline;
  cursor: pointer;
}

@media (max-width: 900px) {
  .home-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .side {
    position: static;
  }
}
</style>
