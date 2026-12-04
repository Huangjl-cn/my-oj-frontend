<template>
  <div class="page question-editor">
    <section class="panel page-head editor-head">
      <h1>{{ updatePage ? "编辑题目" : "创建题目" }}</h1>
      <nav class="section-nav" aria-label="跳到">
        <button
          v-for="section in SECTIONS"
          :key="section.id"
          type="button"
          @click="scrollToSection(section.id)"
        >
          {{ section.label }}
        </button>
      </nav>
      <div class="head-end">
        <span v-if="reviewHint" class="review-hint">{{ reviewHint }}</span>
        <button
          class="btn primary sm"
          type="button"
          :disabled="
            saving ||
            starterCodeLoading ||
            languageLoading ||
            judgeTypeLoading ||
            !judgeTypeOptions.length
          "
          @click="doSubmit"
        >
          <AppIcon :name="saving ? 'spinner' : 'check'" :size="16" />
          {{ submitText }}
        </button>
      </div>
    </section>

    <section v-if="rejectedReason" class="panel review-banner" role="note">
      <span class="review-banner-label">未通过</span>
      {{ rejectedReason }}
    </section>

    <!-- ===== 基本信息 ===== -->
    <section id="section-basic" class="panel form-panel">
      <h2>基本信息</h2>
      <p class="form-hint">标题、难度和知识点会显示在题库列表里。</p>
      <div class="basic-grid">
        <label class="field title-field">
          <span class="field-label">标题</span>
          <UiInput v-model="form.title" placeholder="比如：两数之和" />
        </label>
        <div class="field">
          <span class="field-label">难度</span>
          <UiSegmented
            :model-value="difficulty"
            :options="DIFFICULTY_OPTIONS"
            label="难度"
            @update:model-value="setDifficulty"
          />
        </div>
        <label class="field topics-field">
          <span class="field-label">知识点</span>
          <UiTagInput
            v-model="topicTags"
            placeholder="输入后回车，比如：数组、哈希表"
          />
        </label>
      </div>
    </section>

    <!-- ===== 题面 ===== -->
    <section id="section-content" class="panel form-panel">
      <header class="section-head">
        <div>
          <h2>题面</h2>
          <p class="form-hint">支持 Markdown</p>
        </div>
        <UiSegmented
          v-model="contentTab"
          :options="CONTENT_TABS"
          label="编辑哪一部分"
        />
      </header>
      <div class="md-area">
        <MdEditor
          v-if="contentTab === 'content'"
          key="content"
          :value="form.content"
          image-usage="question"
          :handle-change="onContentChange"
        />
        <MdEditor
          v-else
          key="answer"
          :value="form.answer"
          image-usage="question"
          :handle-change="onAnswerChange"
        />
      </div>
      <p
        v-if="externalImages.length"
        class="external-hint"
        :title="externalImages.map((image) => image.url).join('\n')"
      >
        {{ externalImages.length }} 张外链图片，可能失效
      </p>
    </section>

    <!-- ===== 判题 ===== -->
    <section id="section-judge" class="panel form-panel">
      <h2>判题</h2>
      <p class="form-hint">运行限制、参数和输出</p>

      <div class="limits">
        <label class="field">
          <span class="field-label">时间限制</span>
          <UiNumberInput
            v-model="form.judgeConfig.timeLimit"
            :min="0"
            integer
            unit="ms"
          />
        </label>
        <label class="field">
          <span class="field-label">内存限制</span>
          <UiNumberInput
            v-model="form.judgeConfig.memoryLimit"
            :min="0"
            integer
            unit="KB"
          />
        </label>
        <label class="field">
          <span class="field-label">栈限制</span>
          <UiNumberInput
            v-model="form.judgeConfig.stackLimit"
            :min="0"
            integer
            unit="KB"
          />
        </label>
      </div>

      <div class="io-grid">
        <div class="io-block">
          <header class="io-head">
            <h3>输入参数</h3>
            <span class="field-hint">用例里的输入按这个顺序</span>
            <button
              class="btn sm add-btn"
              type="button"
              :disabled="!judgeTypeOptions.length || cases.busy.loadingAll"
              @click="handleAddParameter"
            >
              <AppIcon name="plus" :size="15" />
              加一个
            </button>
          </header>
          <div
            v-for="(parameter, index) in form.judgeCase.inputDefinitions"
            :key="parameter.key"
            class="parameter-row"
          >
            <span class="parameter-index num">{{ index + 1 }}</span>
            <UiInput v-model="parameter.name" placeholder="参数名" />
            <UiSelect
              :model-value="parameter.type"
              :options="judgeTypeSelectOptions"
              aria-label="参数类型"
              @update:model-value="setInputType(index, $event)"
            />
            <span class="row-actions">
              <button
                class="icon-btn"
                type="button"
                aria-label="上移"
                title="上移"
                :disabled="index === 0"
                @click="moveParameter(index, -1)"
              >
                <AppIcon name="arrow-up" :size="15" />
              </button>
              <button
                class="icon-btn"
                type="button"
                aria-label="下移"
                title="下移"
                :disabled="index === form.judgeCase.inputDefinitions.length - 1"
                @click="moveParameter(index, 1)"
              >
                <AppIcon name="arrow-up" :size="15" class="flip" />
              </button>
              <button
                class="icon-btn danger"
                type="button"
                aria-label="删除参数"
                title="删除"
                @click="handleDeleteParameter(index)"
              >
                <AppIcon name="trash" :size="15" />
              </button>
            </span>
          </div>
          <p v-if="!form.judgeCase.inputDefinitions.length" class="empty-hint">
            还没有输入参数
          </p>
        </div>

        <div class="io-block">
          <header class="io-head">
            <h3>输出类型</h3>
            <span class="field-hint">所有用例共用</span>
          </header>
          <UiSelect
            :model-value="form.judgeCase.outputDefinition.type"
            :options="judgeTypeSelectOptions"
            placeholder="选择输出类型"
            aria-label="输出类型"
            @update:model-value="setOutputType"
          />
        </div>
      </div>
    </section>

    <!-- ===== 标程 ===== -->
    <section id="section-standard" class="panel form-panel">
      <StandardSolutionPanel :cases="cases" :languages="languageOptions" />
    </section>

    <!-- ===== 测试用例 ===== -->
    <section id="section-cases" class="panel form-panel">
      <JudgeCaseTable
        ref="caseTable"
        :cases="cases"
        :parameters="form.judgeCase.inputDefinitions"
        :title="form.title"
        :selected-key="openCase?.key"
        @open="openCase = $event"
      />
    </section>

    <JudgeCaseDrawer
      :cases="cases"
      :item="openCase"
      :parameters="form.judgeCase.inputDefinitions"
      :output-type="form.judgeCase.outputDefinition.type"
      :types="judgeTypeOptions"
      :title="form.title"
      @close="openCase = undefined"
      @navigate="navigateCase"
    />

    <!-- ===== 初始代码 ===== -->
    <section id="section-starter" class="panel form-panel">
      <header class="section-head">
        <div>
          <h2>初始代码</h2>
          <p class="form-hint">
            {{ updatePage ? "编辑器里的初始代码" : "不填就按参数自动生成" }}
          </p>
        </div>
        <button
          v-if="updatePage && languageOptions.length && !starterCodeLoadError"
          class="btn sm"
          type="button"
          :disabled="starterCodeLoading"
          @click="syncStarterCodesToJudgeCase"
        >
          <AppIcon name="refresh" :size="15" />
          按参数重新生成
        </button>
        <label v-if="!updatePage" class="switch-label">
          自定义
          <UiSwitch v-model="starterCodeEnabled" label="自定义初始代码" />
        </label>
      </header>

      <div v-if="starterCodeLoadError" class="starter-alert">
        <span> <b>模板有问题：</b>{{ starterCodeLoadError }} </span>
        <button
          v-if="updatePage && languageOptions.length"
          class="btn sm"
          type="button"
          @click="syncStarterCodesToJudgeCase"
        >
          按参数重新生成
        </button>
      </div>

      <div
        v-if="starterCodeEnabled && languageOptions.length"
        class="starter-workspace"
      >
        <div class="language-tabs" role="tablist" aria-label="语言">
          <button
            v-for="language in languageOptions"
            :key="language.value"
            :class="{ on: activeStarterLanguage === language.value }"
            type="button"
            role="tab"
            :aria-selected="activeStarterLanguage === language.value"
            @click="activeStarterLanguage = language.value"
          >
            {{ language.text }}
          </button>
        </div>
        <div class="starter-editor">
          <CodeEditor
            :value="starterCodes[activeStarterLanguage] || ''"
            :language="activeStarterLanguage"
            :handle-change="onStarterCodeChange"
          />
        </div>
      </div>
    </section>

    <ConfirmDialog
      v-model:visible="showCreateLeaveDialog"
      :title="updatePage ? '不保存就离开？' : '放弃这道题？'"
      :message="
        updatePage ? '还没保存的修改会丢掉。' : '已经填写的内容会丢掉。'
      "
      :confirm-text="updatePage ? '离开' : '放弃'"
      tone="danger"
      @confirm="confirmCreateLeave"
    />
    <ConfirmDialog
      v-model:visible="parameterDelete.visible"
      :title="`删除参数「${parameterDelete.name}」`"
      :message="`${cases.items.length} 个用例里的这一列也会删掉`"
      confirm-text="删除"
      tone="danger"
      @confirm="confirmDeleteParameter"
    />
  </div>
</template>

<script setup lang="ts">
import message from "@arco-design/web-vue/es/message";
import {
  computed,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import { useStore } from "vuex";

import ACCESS_ENUM from "@/access/accessEnum";
import checkAccess from "@/access/checkAccess";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import CodeEditor from "@/components/editor/CodeEditor.vue";
import MdEditor from "@/components/editor/MdEditor.vue";
import JudgeCaseDrawer from "@/components/question/JudgeCaseDrawer.vue";
import JudgeCaseTable from "@/components/question/JudgeCaseTable.vue";
import StandardSolutionPanel from "@/components/question/StandardSolutionPanel.vue";
import AppIcon from "@/components/ui/AppIcon.vue";
import UiInput from "@/components/ui/UiInput.vue";
import UiNumberInput from "@/components/ui/UiNumberInput.vue";
import UiSegmented from "@/components/ui/UiSegmented.vue";
import UiSelect from "@/components/ui/UiSelect.vue";
import UiSwitch from "@/components/ui/UiSwitch.vue";
import UiTagInput from "@/components/ui/UiTagInput.vue";
import { JudgeCaseItem, useJudgeCases } from "@/composables/useJudgeCases";
import { ApiId, parseRouteApiId, toGeneratedApiId } from "@/services/apiId";
import {
  buildJudgeCaseConfig,
  createDefaultJudgeCaseConfig,
  createJudgeCaseConfigDraft,
  createJudgeParameterDraft,
  getSupportedJudgeTypeOptions,
  JudgeCaseConfigDraft,
  JudgeTypeOption,
  validateJudgeDefinitions,
} from "@/services/questionJudgeCase";
import {
  buildStarterCodeList,
  clearQuestionStarterCodeCache,
  getQuestionStarterCodeMap,
  getSupportedLanguageOptions,
  LanguageOption,
  StarterCodeMap,
  StarterCodeServiceError,
} from "@/services/questionStarterCode";
import { findExternalImages } from "@/services/image";
import { normalizeJudgeConfig } from "@/services/questionJudgeConfig";
import { reviewStatusOf, ReviewStatus } from "@/services/questionReview";
import { clearQuestionDraftsForQuestion } from "@/services/questionDraft";
import {
  Difficulty,
  DIFFICULTY_LABELS,
  difficultyOfTag,
  getDifficulty,
} from "@/utils/difficulty";
import { JudgeConfig, QuestionControllerService } from "../../../generated";

interface QuestionForm {
  id?: ApiId;
  title: string;
  tags: string[];
  answer: string;
  content: string;
  judgeConfig: JudgeConfig;
  judgeCase: JudgeCaseConfigDraft;
}

const createDefaultForm = (): QuestionForm => ({
  title: "",
  tags: [],
  answer: "",
  content: "",
  judgeConfig: {
    memoryLimit: 1000,
    stackLimit: 1000,
    timeLimit: 1000,
  },
  judgeCase: {
    inputDefinitions: [],
    outputDefinition: { type: "" },
  },
});

const route = useRoute();
const router = useRouter();
const updatePage = route.path.includes("update");
const form = ref<QuestionForm>(createDefaultForm());

// 题面、题解里引用外站的图：别人删图、开防盗链后会裂，提醒一下（不拦着保存）
const externalImages = computed(() =>
  findExternalImages(
    `${form.value.content ?? ""}\n${form.value.answer ?? ""}`,
    window.location.host
  )
);

// ===== 审核：管理员发的题直接进题库，其他人的要等管理员审核 =====
const store = useStore();
const isAdmin = computed(() =>
  checkAccess(store.state.user.loginUser, ACCESS_ENUM.ADMIN)
);
/** 编辑时这道题现在的审核状态和没通过的理由 */
const reviewStatus = ref<ReviewStatus>("approved");
const reviewMessage = ref("");

const submitText = computed(() => {
  if (updatePage) return "保存修改";
  return isAdmin.value ? "发布题目" : "提交审核";
});

const reviewHint = computed(() => {
  if (!updatePage || isAdmin.value) return "";
  if (reviewStatus.value === "approved") return "改题面或用例要重新审核";
  if (reviewStatus.value === "pending") return "等管理员审核";
  return "";
});

const rejectedReason = computed(() =>
  updatePage && reviewStatus.value === "rejected"
    ? reviewMessage.value || "没写理由"
    : ""
);
const judgeTypeOptions = ref<JudgeTypeOption[]>([]);
const judgeTypeLoading = ref(false);
const languageOptions = ref<LanguageOption[]>([]);
const languageLoading = ref(false);
const starterCodeLoading = ref(false);
const starterCodeEnabled = ref(false);
const starterCodeDirty = ref(false);
const starterCodeLoadError = ref("");
const starterCodes = ref<StarterCodeMap>({});
const activeStarterLanguage = ref("");
const initialCreateFormSnapshot = ref("");
const showCreateLeaveDialog = ref(false);
const pendingCreateLeavePath = ref("");
let allowCreateLeave = false;
const saving = ref(false);

// ===== 用例和标程 =====
const cases = useJudgeCases({
  questionId: () => form.value.id,
  definitions: () => buildJudgeCaseConfig(form.value.judgeCase),
  judgeConfig: () => form.value.judgeConfig,
  types: () => judgeTypeOptions.value,
});
onBeforeUnmount(() => cases.dispose());
const caseTable = ref<InstanceType<typeof JudgeCaseTable>>();
/** 右边抽屉里正在编辑的用例 */
const openCase = ref<JudgeCaseItem>();
const navigateCase = (offset: number) => {
  if (!openCase.value) return;
  const next = cases.items[cases.items.indexOf(openCase.value) + offset];
  if (next) openCase.value = next;
};
// 删掉了就关上抽屉
watch(
  () => cases.items.length,
  () => {
    if (openCase.value && !cases.items.includes(openCase.value)) {
      openCase.value = undefined;
    }
  }
);

// ===== 页面上方的分区导航 =====
const SECTIONS = [
  { id: "section-basic", label: "基本信息" },
  { id: "section-content", label: "题面" },
  { id: "section-judge", label: "判题" },
  { id: "section-standard", label: "标程" },
  { id: "section-cases", label: "测试用例" },
  { id: "section-starter", label: "初始代码" },
];
const scrollToSection = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

// ===== 难度和知识点：都存在 tags 里，难度单独用一组按钮选 =====
const DIFFICULTY_OPTIONS = [
  { value: "", label: "不标" },
  { value: "easy", label: "简单" },
  { value: "medium", label: "中等" },
  { value: "hard", label: "困难" },
];
const difficulty = computed(() => getDifficulty(form.value.tags) ?? "");
const setDifficulty = (value: string) => {
  const topics = form.value.tags.filter((tag) => !difficultyOfTag(tag));
  form.value.tags = value
    ? [DIFFICULTY_LABELS[value as Difficulty], ...topics]
    : topics;
};
const topicTags = computed({
  get: () => form.value.tags.filter((tag) => !difficultyOfTag(tag)),
  set: (tags: string[]) => {
    const difficultyTag = form.value.tags.find((tag) => difficultyOfTag(tag));
    form.value.tags = [
      ...(difficultyTag ? [difficultyTag] : []),
      ...tags.filter((tag) => !difficultyOfTag(tag)),
    ];
  },
});

// 题目描述和参考题解共用一个编辑区，用两个按钮切换
const contentTab = ref("content");
const CONTENT_TABS = [
  { value: "content", label: "题目描述" },
  { value: "answer", label: "参考题解" },
];

const judgeTypeSelectOptions = computed(() =>
  judgeTypeOptions.value.map(({ value, text }) => ({ value, label: text }))
);

const getCreateFormSnapshot = () =>
  JSON.stringify({
    form: form.value,
    starterCodeEnabled: starterCodeEnabled.value,
    starterCodes: starterCodeEnabled.value ? starterCodes.value : {},
  });

const isCreateFormDirty = computed(
  () =>
    !updatePage &&
    initialCreateFormSnapshot.value !== "" &&
    (cases.touched ||
      initialCreateFormSnapshot.value !== getCreateFormSnapshot())
);

const loadJudgeTypeOptions = async () => {
  judgeTypeLoading.value = true;
  try {
    judgeTypeOptions.value = await getSupportedJudgeTypeOptions();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "加载判题类型失败");
  } finally {
    judgeTypeLoading.value = false;
  }
};

const createEmptyStarterCodeMap = () =>
  Object.fromEntries(
    languageOptions.value.map(({ value }) => [value, ""])
  ) as StarterCodeMap;

const loadLanguageOptions = async () => {
  languageLoading.value = true;
  try {
    languageOptions.value = await getSupportedLanguageOptions();
    activeStarterLanguage.value = languageOptions.value[0]?.value || "";
    if (!cases.standard.language) {
      cases.setStandard(
        languageOptions.value[0]?.value || "",
        cases.standard.code
      );
    }
    starterCodes.value = createEmptyStarterCodeMap();
  } catch (error) {
    message.error(error instanceof Error ? error.message : "加载编程语言失败");
  } finally {
    languageLoading.value = false;
  }
};

const loadStarterCodes = async (questionId: ApiId) => {
  starterCodeLoading.value = true;
  starterCodeLoadError.value = "";
  try {
    starterCodes.value = await getQuestionStarterCodeMap(
      questionId,
      languageOptions.value
    );
    starterCodeEnabled.value = true;
    starterCodeDirty.value = false;
  } catch (error) {
    starterCodeEnabled.value = false;
    starterCodeLoadError.value =
      error instanceof StarterCodeServiceError && error.code === 40400
        ? "题目的语言模板缺失或不完整"
        : error instanceof Error
        ? error.message
        : "加载初始代码模板失败";
    message.error(starterCodeLoadError.value);
  } finally {
    starterCodeLoading.value = false;
  }
};

const loadData = async () => {
  const id = parseRouteApiId(route.query.id);
  if (id == null) return;

  const res = await QuestionControllerService.getQuestionById(
    toGeneratedApiId(id)
  );
  if (res.code === 0 && res.data) {
    reviewStatus.value = reviewStatusOf(res.data.reviewStatus);
    reviewMessage.value = res.data.reviewMessage ?? "";
    const defaults = createDefaultForm();
    form.value = {
      id: res.data.id,
      title: res.data.title ?? "",
      answer: res.data.answer ?? "",
      content: res.data.content ?? "",
      tags: res.data.tags ?? defaults.tags,
      judgeCase: createJudgeCaseConfigDraft(
        res.data.judgeCase,
        judgeTypeOptions.value
      ),
      judgeConfig: normalizeJudgeConfig(
        res.data.judgeConfig,
        defaults.judgeConfig
      ),
    };
    if (res.data.standardLanguage) {
      cases.setStandard(res.data.standardLanguage, res.data.standardCode ?? "");
    }
    cases.load(res.data.judgeCases ?? []);
    await loadStarterCodes(id);
  } else {
    message.error("加载失败，" + res.message);
  }
};

// 更新页面离开前总是确认；创建页面只在填了内容时确认
onBeforeRouteLeave((to) => {
  if (allowCreateLeave || (!updatePage && !isCreateFormDirty.value)) {
    return true;
  }
  pendingCreateLeavePath.value = to.fullPath;
  showCreateLeaveDialog.value = true;
  return false;
});

const confirmCreateLeave = () => {
  if (!pendingCreateLeavePath.value) return;
  const path = pendingCreateLeavePath.value;
  pendingCreateLeavePath.value = "";
  showCreateLeaveDialog.value = false;
  allowCreateLeave = true;
  void router.push(path);
};

onMounted(async () => {
  await Promise.all([loadLanguageOptions(), loadJudgeTypeOptions()]);
  if (updatePage) {
    await loadData();
  } else if (judgeTypeOptions.value.length) {
    form.value.judgeCase = createDefaultJudgeCaseConfig(judgeTypeOptions.value);
    cases.addCase();
    cases.touched = false;
  }
  if (!updatePage) {
    initialCreateFormSnapshot.value = getCreateFormSnapshot();
  }
});

watch(starterCodeEnabled, (enabled) => {
  if (enabled && !Object.keys(starterCodes.value).length) {
    starterCodes.value = createEmptyStarterCodeMap();
  }
});

const onStarterCodeChange = (value: string) => {
  if (!activeStarterLanguage.value) return;
  starterCodes.value[activeStarterLanguage.value] = value;
  starterCodeDirty.value = true;
};

const syncStarterCodesToJudgeCase = () => {
  if (!updatePage || !languageOptions.value.length) return;
  starterCodes.value = createEmptyStarterCodeMap();
  starterCodeEnabled.value = true;
  starterCodeDirty.value = true;
  starterCodeLoadError.value = "";
  message.info("已清空模板，提交更新后将按当前参数重新生成");
};

const doSubmit = async () => {
  if (saving.value) return;
  if (!form.value.title.trim()) {
    message.warning("先给题目起个标题");
    scrollToSection("section-basic");
    return;
  }
  const definitionError = validateJudgeDefinitions(
    form.value.judgeCase,
    judgeTypeOptions.value
  );
  if (definitionError) {
    message.warning(definitionError);
    scrollToSection("section-judge");
    return;
  }
  if (cases.run.active) {
    message.warning("标程还在跑");
    return;
  }
  if (!cases.items.length) {
    message.warning("至少要有一个用例");
    scrollToSection("section-cases");
    return;
  }
  const problem = cases.firstProblem();
  if (problem) {
    message.warning(
      `用例 ${cases.items.indexOf(problem) + 1}：${
        cases.statusOf(problem).text
      }`
    );
    void caseTable.value?.flash(problem);
    return;
  }
  saving.value = true;
  try {
    await submitQuestion();
  } finally {
    saving.value = false;
  }
};

/** 作者改完后这道题是不是回到了待审核（管理员改不影响审核） */
const isPendingAfterSave = async () => {
  if (isAdmin.value || form.value.id == null) return false;
  try {
    const res = await QuestionControllerService.getQuestionById(
      toGeneratedApiId(form.value.id)
    );
    return reviewStatusOf(res.data?.reviewStatus) === "pending";
  } catch {
    return false;
  }
};

const submitQuestion = async () => {
  const starterCodeList =
    starterCodeEnabled.value && (!updatePage || starterCodeDirty.value)
      ? buildStarterCodeList(starterCodes.value, languageOptions.value)
      : undefined;
  const requestBody = {
    title: form.value.title,
    tags: form.value.tags,
    answer: form.value.answer,
    content: form.value.content,
    judgeConfig: form.value.judgeConfig,
    judgeCase: buildJudgeCaseConfig(form.value.judgeCase),
    judgeCases: cases.buildSaveCases(),
    standardLanguage: cases.standard.code.trim() ? cases.standard.language : "",
    standardCode: cases.standard.code.trim() ? cases.standard.code : "",
    starterCodeList,
  };

  if (updatePage) {
    const res = await QuestionControllerService.editQuestion({
      ...requestBody,
      id: form.value.id == null ? undefined : toGeneratedApiId(form.value.id),
    });
    if (res.code === 0) {
      if (form.value.id != null) {
        clearQuestionStarterCodeCache(form.value.id);
        clearQuestionDraftsForQuestion(form.value.id);
      }
      allowCreateLeave = true;
      message.success(
        (await isPendingAfterSave()) ? "已保存，等管理员审核" : "已保存"
      );
      router.push(
        route.query.from === "my" ? "/my/question" : "/manage/question"
      );
    } else message.error("更新失败，" + res.message);
  } else {
    const res = await QuestionControllerService.addQuestion(requestBody);
    if (res.code === 0) {
      if (res.data != null) {
        clearQuestionStarterCodeCache(res.data);
        clearQuestionDraftsForQuestion(res.data);
      }
      allowCreateLeave = true;
      if (isAdmin.value) {
        message.success("题目已发布");
        router.push("/questions");
      } else {
        message.success("已提交，等管理员审核");
        router.push("/my/question");
      }
    } else message.error("创建失败，" + res.message);
  }
};

// 改参数时已有的用例跟着调整；大用例要先取全文，取的时候再点不响应
const handleAddParameter = async () => {
  const type = judgeTypeOptions.value[0]?.value;
  if (!type || cases.busy.loadingAll || !(await cases.ensureAllLoaded())) {
    return;
  }
  const index = form.value.judgeCase.inputDefinitions.length;
  form.value.judgeCase.inputDefinitions.push(
    createJudgeParameterDraft(`arg${index + 1}`, type)
  );
  cases.addParameter(type);
};

// 删参数会把每个用例里的这一列一起删掉：有用例时先确认
const parameterDelete = reactive({ visible: false, index: -1, name: "" });

const deleteParameter = async (index: number) => {
  if (cases.busy.loadingAll || !(await cases.ensureAllLoaded())) return;
  form.value.judgeCase.inputDefinitions.splice(index, 1);
  cases.removeParameter(index);
};

const handleDeleteParameter = (index: number) => {
  if (!cases.items.length) {
    void deleteParameter(index);
    return;
  }
  const name = form.value.judgeCase.inputDefinitions[index]?.name.trim();
  Object.assign(parameterDelete, {
    visible: true,
    index,
    name: name || `参数 ${index + 1}`,
  });
};

const confirmDeleteParameter = () => {
  parameterDelete.visible = false;
  void deleteParameter(parameterDelete.index);
};

const moveParameter = async (index: number, offset: -1 | 1) => {
  const targetIndex = index + offset;
  const definitions = form.value.judgeCase.inputDefinitions;
  if (targetIndex < 0 || targetIndex >= definitions.length) return;
  if (cases.busy.loadingAll || !(await cases.ensureAllLoaded())) return;
  [definitions[index], definitions[targetIndex]] = [
    definitions[targetIndex],
    definitions[index],
  ];
  cases.moveParameter(index, targetIndex);
};

const setInputType = async (index: number, type: string) => {
  const parameter = form.value.judgeCase.inputDefinitions[index];
  if (!parameter || parameter.type === type) return;
  parameter.type = type;
  if (await cases.ensureAllLoaded()) cases.recheckAll();
};

const setOutputType = async (type: string) => {
  if (form.value.judgeCase.outputDefinition.type === type) return;
  form.value.judgeCase.outputDefinition.type = type;
  if (await cases.ensureAllLoaded()) cases.recheckAll();
};

const onContentChange = (value: string) => {
  form.value.content = value;
};
const onAnswerChange = (value: string) => {
  form.value.answer = value;
};
</script>

<style scoped>
div.page.question-editor {
  grid-template-rows: none;
  padding-bottom: 20px;
}

/* 标题栏滚动时贴在顶部，随时能保存 */
.review-hint {
  color: var(--muted);
  font-size: 13px;
  white-space: nowrap;
}

/* 没通过的理由：标题栏下面一条 */
.review-banner {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 14px 20px;
  color: var(--body);
  font-size: 14px;
  line-height: 1.6;
}

.review-banner-label {
  flex: none;
  color: var(--danger);
  font-weight: 600;
}

.editor-head {
  position: sticky;
  top: 12px;
  z-index: 20;
  padding-top: 16px;
  padding-bottom: 16px;
}

.section-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}

.section-nav button {
  height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--muted);
  font-size: 13.5px;
  cursor: pointer;
}

.section-nav button:hover {
  background: var(--fill);
  color: var(--ink);
}

.form-panel {
  scroll-margin-top: 96px;
}

.form-panel h2 .count {
  margin-left: 6px;
  color: var(--faint);
  font-size: 14px;
  font-weight: 500;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.section-head h2 {
  margin: 0;
  color: var(--ink);
  font-size: 18px;
  font-weight: 700;
}

.section-head .form-hint {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 13.5px;
}

/* ===== 基本信息 ===== */
.basic-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 16px 20px;
}

.topics-field {
  grid-column: 1 / -1;
}

/* ===== 题面 ===== */
.external-hint {
  margin: 8px 0 0;
  color: var(--warning);
  font-size: 12.5px;
}

.md-area :deep(.bytemd) {
  height: 520px !important;
  border: 1px solid var(--line) !important;
  border-radius: var(--radius-md) !important;
  overflow: hidden;
}

/* ===== 判题 ===== */
.limits {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 220px));
  gap: 14px;
}

.io-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 16px;
  margin-top: 22px;
}

.io-block {
  display: grid;
  align-content: start;
  gap: 8px;
  padding: 14px 14px 16px;
  border-radius: var(--radius-lg);
  background: var(--bg);
}

.io-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 34px;
}

.io-head h3 {
  margin: 0;
  color: var(--ink);
  font-size: 14px;
  font-weight: 700;
}

.field-hint {
  color: var(--faint);
  font-size: 12.5px;
}

.add-btn {
  margin-left: auto;
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}

.parameter-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
}

.parameter-row :deep(.ui-input),
.parameter-row :deep(.ui-select-trigger),
.io-block :deep(.ui-select-trigger) {
  background: var(--panel);
}

.parameter-index {
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

.flip {
  transform: rotate(180deg);
}

.empty-hint {
  margin: 0;
  padding: 14px;
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-md);
  color: var(--faint);
  font-size: 13px;
  text-align: center;
}

/* ===== 初始代码 ===== */
.switch-label {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--body);
  font-size: 13.5px;
}

.starter-alert {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--warning) 10%, transparent);
  color: var(--body);
  font-size: 13.5px;
}

.starter-workspace {
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
}

.language-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 8px;
  border-bottom: 1px solid var(--line);
}

.language-tabs button {
  height: 30px;
  padding: 0 12px;
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: var(--muted);
  font-size: 13px;
  cursor: pointer;
}

.language-tabs button:hover {
  color: var(--ink);
}

.language-tabs button.on {
  background: var(--fill);
  color: var(--ink);
  font-weight: 600;
}

.starter-editor {
  height: 380px;
}

.starter-editor :deep(#code-editor) {
  width: 100% !important;
  height: 380px !important;
}

@media (max-width: 900px) {
  .editor-head {
    position: static;
  }

  .basic-grid,
  .io-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .limits {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
