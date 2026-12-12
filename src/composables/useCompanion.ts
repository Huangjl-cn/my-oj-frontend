import {
  computed,
  reactive,
  Ref,
  ref,
  shallowRef,
  UnwrapNestedRefs,
  watch,
} from "vue";

import { NoteProposal as NoteProposalVO } from "../../generated";
import { ApiId } from "@/services/apiId";
import {
  codeEditStatus,
  CodeEditStatus,
  isProposalBase,
  ProposalResolution,
  resolveProposal,
} from "@/services/codeEditProposal";
import {
  AiModelOption,
  AiSetting,
  CodeEditProposal,
  CodeQuote,
  CodeSnapshot,
  CompanionCompaction,
  CompanionConversation,
  CompanionMessage,
  CompanionSession,
  ContextUsage,
  decideCodeEdit,
  describeCompanionError,
  deleteCompanionConversation,
  getCachedAiSetting,
  getCompanionSession,
  HintStep,
  isKeyProblem,
  LevelSuggestion,
  normalizeThinking,
  saveAiSetting,
  ThinkingEffort,
  listCompanionConversations,
  listCompanionMessages,
  reactToSubmission,
  setHintLevel,
  startCompanionConversation,
  switchCompanionConversation,
} from "@/services/companion";
import { streamCompanion } from "@/services/companionStream";
import {
  loadCollapsedThinking,
  saveCollapsedThinking,
} from "@/services/thinkingFold";
import { instantMoodForJudge, PetMood } from "@/constants/companionMoods";

/** 对话菜单里「整理成笔记」发给鸭鸭的话 */
export const SUMMARIZE_TO_NOTE = "把这段对话整理成一篇笔记";

export type CompanionBusy =
  | "chat"
  | "hint"
  | "solution"
  | "compact"
  | "conversation"
  | null;

export interface StreamingReply {
  type: "chat" | "solution" | "hint";
  text: string;
  thinking: string;
  /** 回答前先在压缩上下文：一共几段、整理完了几段；开始回答（思考或正文）以后清掉 */
  compacting?: CompactProgress | null;
  /** 第一段思考到的时间，和思考用了多久（正文开始时算出） */
  thinkingStart?: number;
  thinkingMs?: number;
  /** 流式中就收起了思考过程：存成消息后保持收起 */
  thinkingCollapsed?: boolean;
}

/** 压缩上下文的进度：较早的对话分段整理，一共 total 段，整理完了 done 段 */
export interface CompactProgress {
  done: number;
  total: number;
}

/** 面板里流式中那条回答的 id */
export const STREAMING_MESSAGE_ID = "streaming";

export interface CodePreview {
  /** 修改建议所在的消息 */
  messageId: ApiId;
  proposal: CodeEditProposal;
  resolution: ProposalResolution;
}

export interface JudgedSubmission {
  id: ApiId;
  status?: number;
  tone: "passed" | "failed" | "pending";
}

export interface UseCompanionOptions {
  questionId: Ref<ApiId | null | undefined>;
  /** 登录后才有陪练 */
  enabled: Ref<boolean>;
  /** 编辑器当前状态，每次请求时现取 */
  getSnapshot: () => CodeSnapshot;
  /** 编辑器里的代码（响应式），用来随时算出每条修改建议还能不能用；不给就用 getSnapshot */
  currentCode?: () => string;
  /** 把应用修改后的代码写回编辑器，返回是否成功 */
  applyCode: (code: string) => boolean;
}

const isPersistedId = (id: ApiId) => /^\d+$/.test(String(id));

/** 调档以后怎么重来：聊天重发那句话，提示再要一条 */
type LevelRetry =
  | { type: "chat"; message: string; quote?: CodeQuote }
  | { type: "hint" };

const sameId = (a?: ApiId | null, b?: ApiId | null) =>
  a != null && b != null && String(a) === String(b);

/**
 * 一道题上的陪练状态：会话（档位、当前对话）、消息、流式回答、代码修改预览和桌宠的心情。
 * 切题时整体重置；进行中的流式请求会被取消（后端照常写完并保存这条回答）。
 */
export const useCompanion = (options: UseCompanionOptions) => {
  const session = ref<CompanionSession | null>(null);
  const loading = ref(false);
  const loadError = ref("");
  const messages = ref<CompanionMessage[]>([]);
  const hasMore = ref(false);
  const loadingMore = ref(false);
  const busy = ref<CompanionBusy>(null);
  const streaming = ref<StreamingReply | null>(null);
  /** 手动压缩上下文的进度，没在压缩时为 null */
  const compactProgress = ref<CompactProgress | null>(null);
  const lastError = ref("");
  const preview = shallowRef<CodePreview | null>(null);
  const panelOpen = ref(false);
  const settingsOpen = ref(false);
  const conversations = ref<CompanionConversation[]>([]);
  const conversationsLoading = ref(false);
  const pet = reactive({
    mood: "idle" as PetMood,
    intensity: 1,
    bubble: "",
    /** 每次变化都会重播动画 */
    beat: 0,
  });

  /** 切题、切对话时加一，用来丢弃过期的异步结果 */
  let generation = 0;
  let localSeq = 0;
  let abortController: AbortController | undefined;
  /** 每条修改建议（按消息 id）对应的请求原文，用来判断代码在这期间有没有变 */
  const sentCodes = new Map<string, string>();
  /** 回答下面的「调到这一档」，按消息 id 记；只在这次打开页面时有，不存 */
  const suggestions = ref<Record<string, LevelSuggestion>>({});
  const suggestionRetries = new Map<string, LevelRetry>();
  /** 收起了思考过程的消息 id（存在浏览器里，换题、刷新都保留） */
  const collapsedThinking = ref<string[]>(loadCollapsedThinking());
  /** 当前用的模型和可选的模型，来自 AI 设置；拿不到时不显示切换 */
  const aiModel = ref("");
  const aiModels = ref<AiModelOption[]>([]);
  /** 提交后点评，随 AI 设置一起拿；拿到之前当作开着（后端关了会返回 null） */
  const submitReaction = ref(true);

  const conversationId = computed(() => session.value?.conversationId);
  const steps = computed<HintStep[]>(() => session.value?.hintSteps ?? []);
  const level = computed(() => session.value?.hintLevel ?? 0);
  /** 看答案的档位：各档下标即档位，最后一档是看答案 */
  const solutionLevel = computed(() => Math.max(steps.value.length - 1, 0));
  const currentStep = computed(() => steps.value[level.value]);
  /** 还比当前档位高的建议（手动调过档就不再显示） */
  const levelSuggestions = computed<Record<string, LevelSuggestion>>(() =>
    Object.fromEntries(
      Object.entries(suggestions.value).filter(
        ([, suggestion]) => suggestion.level > level.value
      )
    )
  );
  const isDirectMode = computed(() => session.value?.hintMode === "direct");
  const thinkingEffort = computed<ThinkingEffort>(() =>
    normalizeThinking(session.value?.thinkingEffort)
  );
  const contextUsage = computed<ContextUsage | undefined>(
    () => session.value?.contextUsage
  );
  /** 当前对话还什么都没说过：这时「新对话」没有意义 */
  const isFreshConversation = computed(
    () => !messages.value.length && !hasMore.value && !streaming.value
  );

  const setMood = (mood: PetMood, intensity = 1) => {
    pet.mood = mood;
    pet.intensity = Math.min(3, Math.max(1, intensity));
    pet.beat += 1;
  };

  const say = (text: string) => {
    pet.bubble = panelOpen.value ? "" : text;
  };

  const abortStream = () => {
    abortController?.abort();
    abortController = undefined;
  };

  const clearSuggestions = () => {
    suggestions.value = {};
    suggestionRetries.clear();
  };

  const rememberSuggestion = (
    messageId: ApiId,
    suggestion: LevelSuggestion | null | undefined,
    retry: LevelRetry
  ) => {
    if (!suggestion) return;
    const key = String(messageId);
    suggestions.value = { ...suggestions.value, [key]: suggestion };
    suggestionRetries.set(key, retry);
  };

  const isThinkingCollapsed = (messageId: ApiId) =>
    String(messageId) === STREAMING_MESSAGE_ID
      ? !!streaming.value?.thinkingCollapsed
      : collapsedThinking.value.includes(String(messageId));

  const setThinkingCollapsed = (messageId: ApiId, collapsed: boolean) => {
    const key = String(messageId);
    if (key === STREAMING_MESSAGE_ID) {
      if (streaming.value) streaming.value.thinkingCollapsed = collapsed;
      return;
    }
    if (collapsedThinking.value.includes(key) === collapsed) return;
    const rest = collapsedThinking.value.filter((id) => id !== key);
    collapsedThinking.value = collapsed ? [...rest, key] : rest;
    saveCollapsedThinking(collapsedThinking.value);
  };

  /** 点了回答上面的「思考了 N 秒」：收起或展开思考过程 */
  const toggleThinking = (messageId: ApiId) =>
    setThinkingCollapsed(messageId, !isThinkingCollapsed(messageId));

  const applyAiSetting = (setting: AiSetting) => {
    aiModel.value = setting.model ?? "";
    aiModels.value = setting.models ?? [];
    submitReaction.value = setting.submitReaction !== false;
  };

  /** 模型是用户级的设置：随会话一起拿，失败了只是不显示切换 */
  const loadAiSetting = async (current: number) => {
    try {
      const setting = await getCachedAiSetting();
      if (current === generation && setting) applyAiSetting(setting);
    } catch {
      // 不影响聊天
    }
  };

  const applySession = (result: CompanionSession) => {
    clearSuggestions();
    session.value = result;
    messages.value = result.messages ?? [];
    hasMore.value = !!result.hasMoreMessages;
  };

  const reset = () => {
    abortStream();
    session.value = null;
    messages.value = [];
    hasMore.value = false;
    busy.value = null;
    streaming.value = null;
    compactProgress.value = null;
    lastError.value = "";
    loadError.value = "";
    preview.value = null;
    sentCodes.clear();
    clearSuggestions();
    conversations.value = [];
    pet.bubble = "";
    setMood("idle");
  };

  const load = async () => {
    const questionId = options.questionId.value;
    const current = ++generation;
    reset();
    if (!options.enabled.value || questionId == null) return;
    loading.value = true;
    void loadAiSetting(current);
    try {
      const result = await getCompanionSession(questionId);
      if (current === generation) applySession(result);
    } catch (error) {
      if (current === generation)
        loadError.value = describeCompanionError(error);
    } finally {
      if (current === generation) loading.value = false;
    }
  };

  /** 重新拉会话和最近消息（自动压缩上下文后，消息列表会多出一条摘要） */
  const refresh = async () => {
    const questionId = options.questionId.value;
    const current = generation;
    if (questionId == null) return;
    try {
      const result = await getCompanionSession(questionId);
      if (current === generation) applySession(result);
    } catch {
      // 刷新失败不影响已有内容
    }
  };

  watch([options.questionId, options.enabled], () => void load(), {
    immediate: true,
  });

  const loadMore = async () => {
    const id = conversationId.value;
    const oldest = messages.value.find((message) => isPersistedId(message.id));
    if (id == null || !oldest || loadingMore.value) return;
    const current = generation;
    loadingMore.value = true;
    try {
      const older = await listCompanionMessages(id, oldest.id);
      if (current !== generation) return;
      messages.value = [...older, ...messages.value];
      hasMore.value = older.length > 0;
    } catch (error) {
      lastError.value = describeCompanionError(error);
    } finally {
      loadingMore.value = false;
    }
  };

  const pushMessage = (message: CompanionMessage) => {
    if (messages.value.some((item) => String(item.id) === String(message.id))) {
      return;
    }
    messages.value = [...messages.value, message];
  };

  const handleFailure = (error: unknown) => {
    lastError.value = describeCompanionError(error);
    if (isKeyProblem(error)) settingsOpen.value = true;
    setMood("confused", 1);
  };

  const updateSession = (patch: Partial<CompanionSession>) => {
    if (session.value) session.value = { ...session.value, ...patch };
  };

  // region 对话

  const loadConversations = async () => {
    const questionId = options.questionId.value;
    if (questionId == null) return;
    const current = generation;
    conversationsLoading.value = true;
    try {
      const list = await listCompanionConversations(questionId);
      if (current === generation) conversations.value = list;
    } catch (error) {
      if (current === generation)
        lastError.value = describeCompanionError(error);
    } finally {
      if (current === generation) conversationsLoading.value = false;
    }
  };

  /** 换成另一段对话：丢弃旧对话上未完成的结果，失败时保持原样 */
  const changeConversation = async (
    request: () => Promise<CompanionSession>
  ) => {
    if (busy.value || !session.value) return false;
    const current = ++generation;
    busy.value = "conversation";
    lastError.value = "";
    conversationsLoading.value = false;
    try {
      const result = await request();
      if (current !== generation) return false;
      applySession(result);
      conversations.value = [];
      return true;
    } catch (error) {
      if (current === generation) handleFailure(error);
      return false;
    } finally {
      if (current === generation) busy.value = null;
    }
  };

  const startConversation = async () => {
    const questionId = options.questionId.value;
    if (questionId == null || isFreshConversation.value) return false;
    const ok = await changeConversation(() =>
      startCompanionConversation(questionId)
    );
    if (ok) setMood("playful", 1);
    return ok;
  };

  const switchConversation = async (id: ApiId) => {
    if (sameId(id, conversationId.value)) return true;
    return changeConversation(() => switchCompanionConversation(id));
  };

  /** 删除一段对话；删的是当前这段时换成后端选的另一段（最近的一段，或新开的） */
  const deleteConversation = async (id: ApiId) => {
    if (busy.value || !session.value) return false;
    const deletingCurrent = sameId(id, conversationId.value);
    const current = deletingCurrent ? ++generation : generation;
    busy.value = "conversation";
    lastError.value = "";
    try {
      const result = await deleteCompanionConversation(id);
      if (current !== generation) return false;
      if (deletingCurrent) applySession(result);
      conversations.value = conversations.value.filter(
        (item) => !sameId(item.id, id)
      );
      return true;
    } catch (error) {
      if (current === generation) handleFailure(error);
      return false;
    } finally {
      if (current === generation) busy.value = null;
    }
  };

  // endregion

  // region 代码修改：预览、接受、拒绝

  const readCode = options.currentCode ?? (() => options.getSnapshot().code);

  const findProposal = (messageId: ApiId) =>
    messages.value.find((item) => sameId(item.id, messageId))?.codeEdits ??
    null;

  /** 每条带代码修改的消息现在的状态，key 是消息 id；随编辑器里的代码变 */
  const codeEditStatuses = computed(() => {
    const code = readCode();
    const statuses: Record<string, CodeEditStatus> = {};
    for (const item of messages.value) {
      if (item.codeEdits) {
        statuses[String(item.id)] = codeEditStatus(item.codeEdits, code);
      }
    }
    return statuses;
  });

  /** 按编辑器现在的代码算出应用后的样子 */
  const resolveFor = async (messageId: ApiId, proposal: CodeEditProposal) => {
    const currentCode = options.getSnapshot().code;
    const baseMatches = await isProposalBase(
      currentCode,
      proposal,
      sentCodes.get(String(messageId))
    );
    return resolveProposal(currentCode, proposal, baseMatches);
  };

  /** 在编辑器里打开对比 */
  const openPreview = async (messageId: ApiId) => {
    const proposal = findProposal(messageId);
    if (!proposal) return;
    const resolution = await resolveFor(messageId, proposal);
    preview.value = { messageId, proposal, resolution };
  };

  const closePreview = () => {
    preview.value = null;
  };

  /** 记下决定：先改本地的，再告诉后端（失败不影响使用，刷新后按代码推断） */
  const markCodeEdit = (messageId: ApiId, status: "accepted" | "rejected") => {
    messages.value = messages.value.map((item) =>
      sameId(item.id, messageId) && item.codeEdits
        ? { ...item, codeEdits: { ...item.codeEdits, status } }
        : item
    );
    if (isPersistedId(messageId)) {
      void decideCodeEdit(messageId, status).catch(() => undefined);
    }
  };

  const applyResolution = (
    messageId: ApiId,
    resolution: ProposalResolution
  ) => {
    if (resolution.applied === 0 || !options.applyCode(resolution.code)) {
      return false;
    }
    // 代码变了，别的对比也过期了
    preview.value = null;
    markCodeEdit(messageId, "accepted");
    return true;
  };

  /** 对比条上点「接受」 */
  const applyPreview = () => {
    const current = preview.value;
    if (!current) return false;
    return applyResolution(current.messageId, current.resolution);
  };

  /**
   * 卡片上点「接受」：能直接改就改；有对不上的或要覆盖之后的改动，先打开对比让用户看一眼。
   * 返回 applied 已经改好 / preview 打开了对比 / stale 改不上
   */
  const acceptCodeEdit = async (
    messageId: ApiId
  ): Promise<"applied" | "preview" | "stale"> => {
    const proposal = findProposal(messageId);
    if (!proposal) return "stale";
    const resolution = await resolveFor(messageId, proposal);
    if (resolution.applied === 0) return "stale";
    if (resolution.needsOverwriteConfirm || resolution.failed.length) {
      preview.value = { messageId, proposal, resolution };
      return "preview";
    }
    return applyResolution(messageId, resolution) ? "applied" : "stale";
  };

  const rejectCodeEdit = (messageId: ApiId) => {
    if (sameId(preview.value?.messageId, messageId)) preview.value = null;
    markCodeEdit(messageId, "rejected");
  };

  /** 刚收到的修改建议：记下请求时的代码，直接打开对比 */
  const receiveProposal = (messageId: ApiId, sentCode: string) => {
    sentCodes.set(String(messageId), sentCode);
    void openPreview(messageId);
  };

  // endregion

  // region 对话、提示、看答案

  /**
   * 这道题还没有对话（打开题目时不建，免得每看一道题都写库）：要说话了先开一段，返回它的 id。
   * 开不了时提示原因、返回 undefined
   */
  const ensureConversation = async (): Promise<ApiId | undefined> => {
    const id = conversationId.value;
    if (id != null) return id;
    const questionId = options.questionId.value;
    if (questionId == null) return undefined;
    const current = generation;
    try {
      const result = await startCompanionConversation(questionId);
      if (current !== generation || result.conversationId == null) {
        return undefined;
      }
      // 只换对话 id：新开的对话是空的，界面上已有的（刚发出的这句）留着
      updateSession({
        conversationId: result.conversationId,
        contextUsage: result.contextUsage,
      });
      return result.conversationId;
    } catch (error) {
      if (current === generation) handleFailure(error);
      return undefined;
    }
  };

  const STREAM_PATHS = {
    chat: "/companion/chat",
    solution: "/companion/solution",
    hint: "/companion/hint/stream",
  } as const;

  const runStream = async (
    type: StreamingReply["type"],
    body: { message?: string; quote?: CodeQuote },
    snapshot: CodeSnapshot
  ) => {
    const id = await ensureConversation();
    if (id == null) return false;
    const current = generation;
    abortStream();
    const controller = new AbortController();
    abortController = controller;
    busy.value = type;
    lastError.value = "";
    streaming.value = { type, text: "", thinking: "" };
    setMood("thinking");
    let proposal: CodeEditProposal | undefined;
    let notes: NoteProposalVO[] | undefined;
    try {
      const done = await streamCompanion(
        STREAM_PATHS[type],
        { conversationId: id, snapshot, ...body },
        {
          onCompacting: (doneParts, total) => {
            if (streaming.value) {
              streaming.value.compacting = { done: doneParts, total };
            }
          },
          onThinking: (text) => {
            if (!streaming.value) return;
            streaming.value.compacting = null;
            streaming.value.thinkingStart ??= Date.now();
            streaming.value.thinking += text;
          },
          onDelta: (text) => {
            if (!streaming.value) return;
            streaming.value.compacting = null;
            const { thinkingStart, thinkingMs } = streaming.value;
            if (thinkingStart != null && thinkingMs == null) {
              streaming.value.thinkingMs = Date.now() - thinkingStart;
            }
            streaming.value.text += text;
          },
          onEdits: (edits) => {
            proposal = edits;
          },
          onNotes: (list) => {
            notes = list;
          },
        },
        controller.signal
      );
      if (current !== generation) return true;
      const reply = streaming.value as StreamingReply | null;
      if (reply?.thinkingCollapsed) {
        setThinkingCollapsed(done.messageId, true);
      }
      pushMessage({
        id: done.messageId,
        role: "assistant",
        type,
        hintLevel:
          done.messageLevel ??
          (type === "solution" ? solutionLevel.value : null),
        content: reply?.text ?? "",
        thinking: reply?.thinking || null,
        thinkingMs: reply?.thinkingMs ?? null,
        codeEdits: proposal ?? null,
        noteEdits: notes ?? null,
      });
      updateSession({
        hintLevel: done.hintLevel,
        contextUsage: done.contextUsage,
      });
      setMood(type === "solution" ? "proud" : "encouraging", 1);
      if (type === "chat" && body.message) {
        rememberSuggestion(done.messageId, done.levelSuggestion, {
          type: "chat",
          message: body.message,
          quote: body.quote,
        });
      } else if (type === "hint") {
        rememberSuggestion(done.messageId, done.levelSuggestion, {
          type: "hint",
        });
      }
      if (proposal) receiveProposal(done.messageId, snapshot.code);
      if (done.compacted) void refresh();
      return true;
    } catch (error) {
      if (controller.signal.aborted || current !== generation) return false;
      handleFailure(error);
      return false;
    } finally {
      if (current === generation) {
        busy.value = null;
        streaming.value = null;
      }
      if (abortController === controller) abortController = undefined;
    }
  };

  /**
   * 发一条消息，quote 是选中代码提问时引用的那一段；失败时返回 false，调用方可以把输入框内容还原
   */
  const send = async (text: string, quote?: CodeQuote) => {
    const content = text.trim();
    if (!content || busy.value) return false;
    const snapshot = options.getSnapshot();
    const local: CompanionMessage = {
      id: `local-${++localSeq}`,
      role: "user",
      type: "chat",
      content,
      quote: quote ?? null,
    };
    pushMessage(local);
    const ok = await runStream("chat", { message: content, quote }, snapshot);
    if (!ok) {
      messages.value = messages.value.filter((item) => item.id !== local.id);
    }
    return ok;
  };

  /** 让鸭鸭把当前对话整理成一篇笔记（就是发一句话，鸭鸭用笔记工具提议新建） */
  const summarizeToNote = () => send(SUMMARIZE_TO_NOTE);

  const showSolution = async () => {
    if (busy.value) return false;
    return runStream("solution", {}, options.getSnapshot());
  };

  /** 按当前档位要一条提示，不改变档位；提示的字和聊天一样一个个出来 */
  const askHint = async () => {
    if (busy.value) return false;
    return runStream("hint", {}, options.getSnapshot());
  };

  /** 调档位（看答案以下），只改档位，不生成内容；返回调好了没有 */
  const changeLevel = async (target: number) => {
    const questionId = options.questionId.value;
    if (target === level.value) return true;
    if (questionId == null || busy.value) return false;
    const current = generation;
    const before = level.value;
    try {
      const state = await setHintLevel(questionId, target);
      if (current !== generation) return false;
      updateSession({
        hintLevel: state.hintLevel,
        effectiveLevel: state.effectiveLevel,
      });
      setMood(target < before ? "playful" : "thoughtful", 1);
      return true;
    } catch (error) {
      if (current === generation) handleFailure(error);
      return false;
    }
  };

  /** 输入框下面改思考强度：存进 AI 设置，下一次请求起生效 */
  const changeThinking = async (effort: ThinkingEffort) => {
    if (effort === thinkingEffort.value) return true;
    const current = generation;
    try {
      const setting = await saveAiSetting({ thinkingEffort: effort });
      if (current !== generation) return false;
      updateSession({
        thinkingEffort: normalizeThinking(setting.thinkingEffort),
      });
      return true;
    } catch (error) {
      if (current === generation) handleFailure(error);
      return false;
    }
  };

  /** 输入框下面换模型：存进 AI 设置，下一次请求起生效；上下文上限跟着模型变 */
  const changeModel = async (model: string) => {
    if (model === aiModel.value) return true;
    const current = generation;
    try {
      const setting = await saveAiSetting({ model });
      if (current !== generation) return false;
      applyAiSetting(setting);
      const limit = aiModels.value.find(
        (option) => option.id === setting.model
      )?.contextWindow;
      const usage = session.value?.contextUsage;
      if (usage && limit) {
        updateSession({
          contextUsage: {
            ...usage,
            limitTokens: limit,
            ratio: usage.usedTokens / limit,
            // 压缩线是 token 数，换了窗口比例跟着变
            ...(usage.compactTokens
              ? { compactRatio: Math.min(1, usage.compactTokens / limit) }
              : {}),
          },
        });
      }
      return true;
    } catch (error) {
      if (current === generation) handleFailure(error);
      return false;
    }
  };

  /**
   * 点了回答下面的「调到这一档」：调档后重发刚才那句（提示就再要一条）。
   * 建议的是看答案时返回 "solution"，由界面先确认再走看答案。
   */
  const followLevelSuggestion = async (messageId: ApiId) => {
    const key = String(messageId);
    const suggestion = suggestions.value[key];
    if (!suggestion || busy.value) return false;
    if (suggestion.level >= solutionLevel.value) return "solution" as const;
    if (!(await changeLevel(suggestion.level))) return false;
    const retry = suggestionRetries.get(key);
    const rest = { ...suggestions.value };
    delete rest[key];
    suggestions.value = rest;
    suggestionRetries.delete(key);
    if (retry?.type === "chat") return send(retry.message, retry.quote);
    if (retry?.type === "hint") return askHint();
    return true;
  };

  /** 手动压缩上下文：长对话要整理好几段，边做边更新进度 */
  const compact = async (): Promise<CompanionCompaction | undefined> => {
    const id = conversationId.value;
    if (id == null || busy.value) return undefined;
    const current = generation;
    abortStream();
    const controller = new AbortController();
    abortController = controller;
    busy.value = "compact";
    lastError.value = "";
    compactProgress.value = null;
    try {
      const result = await streamCompanion<CompanionCompaction>(
        "/companion/compact/stream",
        { conversationId: id },
        {
          onCompacting: (done, total) => {
            if (current === generation) compactProgress.value = { done, total };
          },
        },
        controller.signal
      );
      if (current !== generation) return undefined;
      updateSession({ contextUsage: result.contextUsage });
      if (result.compacted) await refresh();
      return result;
    } catch (error) {
      if (controller.signal.aborted || current !== generation) return undefined;
      handleFailure(error);
      return undefined;
    } finally {
      if (current === generation) {
        busy.value = null;
        compactProgress.value = null;
      }
      if (abortController === controller) abortController = undefined;
    }
  };

  // endregion

  // region 笔记提议

  /** 用户接受或拒绝了某条笔记提议：换成后端标记好的那条 */
  const replaceNoteProposal = (
    messageId: ApiId,
    index: number,
    updated: NoteProposalVO
  ) => {
    messages.value = messages.value.map((item) => {
      if (!sameId(item.id, messageId) || !item.noteEdits?.[index]) return item;
      const noteEdits = [...item.noteEdits];
      noteEdits[index] = updated;
      return { ...item, noteEdits };
    });
  };

  // endregion

  // region 提交后的反应

  /** 判题出了终态时调用：先按结果立刻播动作，再换成陪练的反应（关了提交后点评就只播动作） */
  const onJudged = async (submission: JudgedSubmission) => {
    if (!session.value) return;
    const current = generation;
    setMood(instantMoodForJudge(submission.tone, submission.status), 2);
    if (!submitReaction.value) return;
    try {
      const reaction = await reactToSubmission(submission.id);
      // 设置还没拿到时就判完了：后端关了点评返回 null
      if (current !== generation || !reaction) return;
      setMood(reaction.mood, reaction.moodIntensity);
      say(reaction.message);
      // 还没有对话时，反应建的就是当前对话
      if (conversationId.value == null && reaction.conversationId != null) {
        updateSession({ conversationId: reaction.conversationId });
      }
      // 反应记在后端的当前对话里；不是正在看的这段（比如另一个标签页切过对话）就不插进列表
      if (!sameId(reaction.conversationId, conversationId.value)) return;
      pushMessage({
        id: reaction.messageId,
        role: "assistant",
        type: "reaction",
        mood: reaction.mood,
        moodIntensity: reaction.moodIntensity,
        submissionId: reaction.submissionId,
        content: reaction.message,
      });
    } catch {
      if (current === generation) setMood("idle");
    }
  };

  // endregion

  const openPanel = () => {
    panelOpen.value = true;
    pet.bubble = "";
  };

  const closePanel = () => {
    panelOpen.value = false;
  };

  const dismissBubble = () => {
    pet.bubble = "";
  };

  const setSettingsOpen = (open: boolean) => {
    settingsOpen.value = open;
  };

  return {
    session,
    loading,
    loadError,
    messages,
    hasMore,
    loadingMore,
    busy,
    streaming,
    compactProgress,
    lastError,
    preview,
    panelOpen,
    settingsOpen,
    conversations,
    conversationsLoading,
    pet,
    conversationId,
    steps,
    level,
    solutionLevel,
    currentStep,
    levelSuggestions,
    isDirectMode,
    thinkingEffort,
    aiModel,
    aiModels,
    contextUsage,
    isFreshConversation,
    load,
    loadMore,
    loadConversations,
    startConversation,
    switchConversation,
    deleteConversation,
    send,
    askHint,
    showSolution,
    summarizeToNote,
    replaceNoteProposal,
    changeLevel,
    followLevelSuggestion,
    changeThinking,
    changeModel,
    isThinkingCollapsed,
    toggleThinking,
    compact,
    onJudged,
    codeEditStatuses,
    openPreview,
    closePreview,
    applyPreview,
    acceptCodeEdit,
    rejectCodeEdit,
    openPanel,
    closePanel,
    dismissBubble,
    setSettingsOpen,
    setMood,
  };
};

export type CompanionController = ReturnType<typeof useCompanion>;

/** 视图里用 reactive() 包一层，模板和子组件里直接读值 */
export type CompanionState = UnwrapNestedRefs<CompanionController>;
