import type { Mock } from "vitest";
import { ref } from "vue";

import {
  STREAMING_MESSAGE_ID,
  SUMMARIZE_TO_NOTE,
  useCompanion,
} from "@/composables/useCompanion";
import {
  CompanionApiError,
  CompanionSession,
  decideCodeEdit,
  deleteCompanionConversation,
  getCachedAiSetting,
  getCompanionSession,
  reactToSubmission,
  saveAiSetting,
  setHintLevel,
  startCompanionConversation,
  switchCompanionConversation,
  toModelChoice,
} from "@/services/companion";
import {
  CompanionStreamHandlers,
  streamCompanion,
} from "@/services/companionStream";
import { ApiId } from "@/services/apiId";

vi.mock("../../generated", () => ({ OpenAPI: { BASE: "/api" } }));
vi.mock("@/services/companionStream", () => ({ streamCompanion: vi.fn() }));
vi.mock("@/services/companion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/companion")>()),
  getCompanionSession: vi.fn(),
  listCompanionMessages: vi.fn(),
  listCompanionConversations: vi.fn(),
  startCompanionConversation: vi.fn(),
  switchCompanionConversation: vi.fn(),
  reactToSubmission: vi.fn(),
  setHintLevel: vi.fn(),
  deleteCompanionConversation: vi.fn(),
  decideCodeEdit: vi.fn(),
  saveAiSetting: vi.fn(),
  getCachedAiSetting: vi.fn(),
}));

const mockedSession = getCompanionSession as Mock;
const mockedStream = streamCompanion as Mock;
const mockedReact = reactToSubmission as Mock;
const mockedSetLevel = setHintLevel as Mock;
const mockedStart = startCompanionConversation as Mock;
const mockedSwitch = switchCompanionConversation as Mock;
const mockedDecide = decideCodeEdit as Mock;
const mockedSaveSetting = saveAiSetting as Mock;
const mockedGetSetting = getCachedAiSetting as Mock;

const models = [
  {
    id: "deepseek-flash",
    displayName: "DeepSeek Flash（快、便宜）",
    contextWindow: 1000000,
  },
  {
    id: "deepseek-v4-pro",
    displayName: "DeepSeek V4 Pro（更强）",
    contextWindow: 500000,
  },
];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** 下一次流式请求当成提示：字从 delta 推过来，结束时带上这条按哪一档给的 */
const streamHint = (
  messageId: string,
  text: string,
  level: number,
  levelSuggestion?: { level: number; title: string; reason: string }
) =>
  mockedStream.mockImplementationOnce(
    async (
      _path: string,
      _body: unknown,
      handlers: CompanionStreamHandlers
    ) => {
      handlers.onDelta?.(text);
      return {
        messageId,
        hintLevel: level,
        messageLevel: level,
        contextUsage: session().contextUsage,
        compacted: false,
        levelSuggestion,
      };
    }
  );

const steps = ["不插手", "搭把手", "手把手", "看答案"].map((title, level) => ({
  level,
  title,
  description: title,
  codeScope: title,
}));

const session = (
  overrides: Partial<CompanionSession> = {}
): CompanionSession => ({
  questionId: "7",
  conversationId: "50",
  hintLevel: 0,
  effectiveLevel: 0,
  hintMode: "guided",
  hintSteps: steps,
  canCallModel: true,
  mockMode: false,
  personaName: "栗子",
  contextUsage: {
    usedTokens: 1000,
    limitTokens: 1000000,
    ratio: 0.001,
    compactRatio: 0.8,
    estimated: false,
  },
  messages: [],
  hasMoreMessages: false,
  ...overrides,
});

const code = "int a = 1\n";

const setup = (questionId: ApiId | null = "7") => {
  const id = ref<ApiId | null>(questionId);
  const enabled = ref(true);
  const applyCode = vi.fn().mockReturnValue(true);
  const companion = useCompanion({
    questionId: id,
    enabled,
    getSnapshot: () => ({ code, language: "java", cursorLine: 1 }),
    applyCode,
  });
  return { companion, id, enabled, applyCode };
};

describe("useCompanion", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockedSession.mockResolvedValue(session());
    mockedDecide.mockResolvedValue({});
    mockedGetSetting.mockResolvedValue({ model: "deepseek-flash", models });
    localStorage.clear();
  });

  it("loads the session of the current question only when logged in", async () => {
    const { companion, enabled } = setup();
    await flush();

    expect(mockedSession).toHaveBeenCalledWith("7");
    expect(companion.conversationId.value).toBe("50");
    expect(companion.currentStep.value?.title).toBe("不插手");
    expect(companion.solutionLevel.value).toBe(3);

    enabled.value = false;
    await flush();
    expect(companion.session.value).toBeNull();
  });

  it("streams a chat reply in the current conversation and previews the code edit", async () => {
    const proposal = {
      baseHash: "h",
      edits: [
        {
          kind: "replace",
          oldText: "int a = 1",
          newText: "int a = 1;",
          startLine: 1,
        },
      ],
      resultCode: "int a = 1;\n",
    };
    mockedStream.mockImplementation(async (path, body, handlers) => {
      handlers.onDelta("补上");
      handlers.onDelta("分号了");
      handlers.onEdits(proposal);
      return {
        messageId: "21",
        hintLevel: 0,
        contextUsage: session().contextUsage,
        compacted: false,
      };
    });
    const { companion, applyCode } = setup();
    await flush();

    await expect(companion.send("帮我看看")).resolves.toBe(true);
    await flush();

    expect(mockedStream.mock.calls[0][1]).toMatchObject({
      conversationId: "50",
      message: "帮我看看",
      snapshot: { code, language: "java", cursorLine: 1 },
    });
    expect(companion.messages.value.map((item) => item.content)).toEqual([
      "帮我看看",
      "补上分号了",
    ]);
    expect(companion.busy.value).toBeNull();
    expect(companion.preview.value?.resolution.code).toBe("int a = 1;\n");

    expect(companion.codeEditStatuses.value["21"]).toBe("pending");

    expect(companion.applyPreview()).toBe(true);
    expect(applyCode).toHaveBeenCalledWith("int a = 1;\n");
    expect(companion.preview.value).toBeNull();
    // 接受记到消息上，也告诉后端
    expect(companion.messages.value[1].codeEdits?.status).toBe("accepted");
    expect(companion.codeEditStatuses.value["21"]).toBe("accepted");
    expect(mockedDecide).toHaveBeenCalledWith("21", "accepted");
  });

  it("accepts from the card directly and rejects without touching the code", async () => {
    const edit = (id: string) => ({
      id,
      role: "assistant" as const,
      type: "chat" as const,
      content: "改好了",
      codeEdits: {
        baseHash: "h",
        edits: [
          {
            kind: "replace" as const,
            oldText: "int a = 1",
            newText: "int a = 1;",
            startLine: 1,
          },
        ],
        resultCode: "int a = 1;\n",
        status: "pending" as const,
      },
    });
    mockedSession.mockResolvedValue(
      session({ messages: [edit("31"), edit("32")] })
    );
    const { companion, applyCode } = setup();
    await flush();

    // 刚打开对比，然后拒绝：对比关掉，代码不动
    await companion.openPreview("32");
    expect(companion.preview.value?.messageId).toBe("32");
    companion.rejectCodeEdit("32");
    expect(companion.preview.value).toBeNull();
    expect(companion.codeEditStatuses.value["32"]).toBe("rejected");
    expect(mockedDecide).toHaveBeenCalledWith("32", "rejected");
    expect(applyCode).not.toHaveBeenCalled();

    // 代码没变过，卡片上点接受直接改
    await expect(companion.acceptCodeEdit("31")).resolves.toBe("applied");
    expect(applyCode).toHaveBeenCalledWith("int a = 1;\n");
    expect(companion.codeEditStatuses.value["31"]).toBe("accepted");
  });

  it("opens the comparison first when a rewrite would overwrite later changes", async () => {
    mockedSession.mockResolvedValue(
      session({
        messages: [
          {
            id: "33",
            role: "assistant",
            type: "solution",
            content: "参考代码",
            codeEdits: {
              baseHash: "not-this-code",
              edits: [{ kind: "rewrite", newText: "new code", startLine: 1 }],
              resultCode: "new code\n",
            },
          },
        ],
      })
    );
    const { companion, applyCode } = setup();
    await flush();

    await expect(companion.acceptCodeEdit("33")).resolves.toBe("preview");
    expect(applyCode).not.toHaveBeenCalled();
    expect(companion.preview.value?.resolution.needsOverwriteConfirm).toBe(
      true
    );
  });

  it("keeps the note proposals on the reply and marks one applied", async () => {
    const note = { kind: "create", title: "两数之和 笔记", applied: false };
    mockedStream.mockImplementation(async (path, body, handlers) => {
      handlers.onDelta("整理好了");
      handlers.onNotes([note]);
      return {
        messageId: "22",
        hintLevel: 0,
        contextUsage: session().contextUsage,
        compacted: false,
      };
    });
    const { companion } = setup();
    await flush();

    await expect(companion.summarizeToNote()).resolves.toBe(true);

    expect(mockedStream.mock.calls[0][1]).toMatchObject({
      message: SUMMARIZE_TO_NOTE,
    });
    const reply = companion.messages.value[1];
    expect(reply.noteEdits).toEqual([note]);

    companion.replaceNoteProposal("22", 0, {
      ...note,
      applied: true,
      noteId: 30,
    });
    expect(companion.messages.value[1].noteEdits?.[0]).toMatchObject({
      applied: true,
      noteId: 30,
    });
    // 别的消息、不存在的下标不受影响
    companion.replaceNoteProposal("21", 0, { ...note, title: "别的" });
    companion.replaceNoteProposal("22", 3, { ...note, title: "别的" });
    expect(companion.messages.value[1].noteEdits).toHaveLength(1);
    expect(companion.messages.value[1].noteEdits?.[0].title).toBe(
      "两数之和 笔记"
    );
  });

  it("opens a conversation on the first message when the question has none yet", async () => {
    // 打开题目时取会话不建对话（conversationId 为空），第一次说话才开一段
    mockedSession.mockResolvedValue(session({ conversationId: null }));
    mockedStart.mockResolvedValue(session({ conversationId: "60" }));
    mockedStream.mockResolvedValue({
      messageId: "61",
      hintLevel: 0,
      contextUsage: session().contextUsage,
      compacted: false,
    });
    const { companion } = setup();
    await flush();
    expect(companion.session.value?.conversationId).toBeNull();

    await expect(companion.send("怎么想")).resolves.toBe(true);

    expect(mockedStart).toHaveBeenCalledWith("7");
    expect(mockedStream.mock.calls[0][1]).toMatchObject({
      conversationId: "60",
    });
    expect(companion.session.value?.conversationId).toBe("60");
    // 发出去的那句还在
    expect(companion.messages.value.some((m) => m.content === "怎么想")).toBe(
      true
    );
  });

  it("takes the conversation a reaction created when there was none", async () => {
    mockedSession.mockResolvedValue(session({ conversationId: null }));
    mockedGetSetting.mockResolvedValue({ submitReaction: true, models });
    mockedReact.mockResolvedValue({
      messageId: "71",
      submissionId: "5",
      mood: "happy",
      moodIntensity: 1,
      conversationId: "70",
      message: "过了！",
      fallback: false,
    });
    const { companion } = setup();
    await flush();

    await companion.onJudged({ id: "5", status: 2, tone: "passed" });

    expect(companion.session.value?.conversationId).toBe("70");
    expect(companion.messages.value.map((m) => m.id)).toContain("71");
  });

  it("sends the quoted code with the question and keeps it on the message", async () => {
    mockedStream.mockResolvedValue({
      messageId: "22",
      hintLevel: 0,
      contextUsage: session().contextUsage,
      compacted: false,
    });
    const { companion } = setup();
    await flush();
    const quote = { startLine: 1, endLine: 1, code: "int a = 1" };

    await companion.send("这里少了什么？", quote);

    expect(mockedStream.mock.calls[0][1]).toMatchObject({
      message: "这里少了什么？",
      quote,
    });
    expect(companion.messages.value[0]).toMatchObject({
      role: "user",
      quote,
    });
  });

  it("drops the unsent message and opens settings when the key is missing", async () => {
    mockedStream.mockRejectedValue(new CompanionApiError(40020, "未配置"));
    const { companion } = setup();
    await flush();

    await expect(companion.send("在吗")).resolves.toBe(false);

    expect(companion.messages.value).toEqual([]);
    expect(companion.settingsOpen.value).toBe(true);
    expect(companion.lastError.value).toContain("API Key");
  });

  it("asks a hint at the current level without moving it", async () => {
    mockedSession.mockResolvedValue(session({ hintLevel: 2 }));
    streamHint("30", "看看数据范围", 2);
    const { companion } = setup();
    await flush();

    await companion.askHint();

    expect(mockedStream).toHaveBeenCalledWith(
      "/companion/hint/stream",
      expect.objectContaining({
        conversationId: "50",
        snapshot: expect.objectContaining({ code }),
      }),
      expect.anything(),
      expect.anything()
    );
    expect(companion.level.value).toBe(2);
    expect(companion.messages.value[0]).toMatchObject({
      type: "hint",
      hintLevel: 2,
      content: "看看数据范围",
    });
  });

  it("changes the level only through the level API", async () => {
    mockedSetLevel.mockResolvedValue({
      questionId: "7",
      hintLevel: 2,
      effectiveLevel: 2,
    });
    const { companion } = setup();
    await flush();

    await expect(companion.changeLevel(2)).resolves.toBe(true);

    expect(mockedSetLevel).toHaveBeenCalledWith("7", 2);
    expect(companion.currentStep.value?.title).toBe("手把手");
    expect(mockedStream).not.toHaveBeenCalled();
  });

  it("offers a higher level under a reply and resends after switching to it", async () => {
    mockedSession.mockResolvedValue(session({ hintLevel: 1 }));
    mockedStream.mockResolvedValueOnce({
      messageId: "24",
      hintLevel: 1,
      contextUsage: session().contextUsage,
      compacted: false,
      levelSuggestion: { level: 2, title: "手把手", reason: "写解题逻辑" },
    });
    mockedSetLevel.mockResolvedValue({
      questionId: "7",
      hintLevel: 2,
      effectiveLevel: 2,
    });
    const { companion } = setup();
    await flush();
    await companion.send("帮我把函数写完");

    expect(companion.levelSuggestions.value["24"]).toMatchObject({
      level: 2,
      reason: "写解题逻辑",
    });

    mockedStream.mockResolvedValueOnce({
      messageId: "26",
      hintLevel: 2,
      contextUsage: session().contextUsage,
      compacted: false,
    });
    await expect(companion.followLevelSuggestion("24")).resolves.toBe(true);

    expect(mockedSetLevel).toHaveBeenCalledWith("7", 2);
    expect(mockedStream).toHaveBeenLastCalledWith(
      "/companion/chat",
      expect.objectContaining({ message: "帮我把函数写完" }),
      expect.anything(),
      expect.anything()
    );
    expect(companion.levelSuggestions.value).toEqual({});
  });

  it("asks for another hint after switching, and leaves the answer to a confirm", async () => {
    streamHint("31", "这一档说到头了", 2, {
      level: 3,
      title: "看答案",
      reason: "多说一点",
    });
    streamHint("32", "先看看数据范围", 1, {
      level: 2,
      title: "手把手",
      reason: "多说一点",
    });
    streamHint("33", "用哈希表", 2);
    mockedSetLevel.mockResolvedValue({
      questionId: "7",
      hintLevel: 2,
      effectiveLevel: 2,
    });
    const { companion } = setup();
    await flush();

    await companion.askHint();
    await expect(companion.followLevelSuggestion("31")).resolves.toBe(
      "solution"
    );
    expect(mockedSetLevel).not.toHaveBeenCalled();

    await companion.askHint();
    await expect(companion.followLevelSuggestion("32")).resolves.toBe(true);
    expect(mockedSetLevel).toHaveBeenCalledWith("7", 2);
    expect(mockedStream).toHaveBeenCalledTimes(3);
    // 调到手把手以后，「多说一点」那条建议就不再显示
    expect(companion.levelSuggestions.value["32"]).toBeUndefined();
  });

  it("changes the thinking effort through the AI setting", async () => {
    mockedSaveSetting.mockResolvedValue({ thinkingEffort: "high" });
    const { companion } = setup();
    await flush();
    expect(companion.thinkingEffort.value).toBe("low");

    await expect(companion.changeThinking("high")).resolves.toBe(true);

    expect(mockedSaveSetting).toHaveBeenCalledWith({ thinkingEffort: "high" });
    expect(companion.thinkingEffort.value).toBe("high");
    await expect(companion.changeThinking("high")).resolves.toBe(true);
    expect(mockedSaveSetting).toHaveBeenCalledTimes(1);
  });

  it("keeps the streamed thinking on the reply", async () => {
    mockedStream.mockImplementation(async (path, body, handlers) => {
      handlers.onThinking("先看看循环条件，");
      handlers.onThinking("多走了一步。");
      handlers.onDelta("循环多走了一步");
      return {
        messageId: "27",
        hintLevel: 1,
        contextUsage: session().contextUsage,
        compacted: false,
      };
    });
    const { companion } = setup();
    await flush();

    await companion.send("为什么越界");

    const reply = companion.messages.value[companion.messages.value.length - 1];
    expect(reply).toMatchObject({
      id: "27",
      content: "循环多走了一步",
      thinking: "先看看循环条件，多走了一步。",
    });
    expect(reply.thinkingMs).toBeGreaterThanOrEqual(0);
  });

  it("keeps a collapsed thinking collapsed after the reply is saved and after reloading", async () => {
    let finish: () => void = () => undefined;
    mockedStream.mockImplementation(
      (path, body, handlers) =>
        new Promise((resolve) => {
          handlers.onThinking("先看循环条件。");
          finish = () => {
            handlers.onDelta("多走了一步");
            resolve({
              messageId: "27",
              hintLevel: 1,
              contextUsage: session().contextUsage,
              compacted: false,
            });
          };
        })
    );
    const { companion } = setup();
    await flush();

    const sending = companion.send("为什么越界");
    await flush();
    expect(companion.isThinkingCollapsed(STREAMING_MESSAGE_ID)).toBe(false);
    companion.toggleThinking(STREAMING_MESSAGE_ID);
    expect(companion.isThinkingCollapsed(STREAMING_MESSAGE_ID)).toBe(true);
    finish();
    await sending;

    // 流式那条换成存好的回答，收起状态跟过去
    expect(companion.isThinkingCollapsed("27")).toBe(true);
    expect(companion.isThinkingCollapsed("26")).toBe(false);

    // 换题、刷新以后（新的 useCompanion）还是收起的；再点一下展开
    const again = setup().companion;
    expect(again.isThinkingCollapsed("27")).toBe(true);
    again.toggleThinking("27");
    expect(setup().companion.isThinkingCollapsed("27")).toBe(false);
  });

  it("switches the model from the composer and follows its context window", async () => {
    mockedSaveSetting.mockResolvedValue({
      model: "deepseek-v4-pro",
      models,
    });
    const { companion } = setup();
    await flush();
    expect(companion.aiModel.value).toBe("deepseek-flash");
    expect(companion.aiModels.value).toHaveLength(2);

    await expect(companion.changeModel("deepseek-v4-pro")).resolves.toBe(true);

    expect(mockedSaveSetting).toHaveBeenCalledWith({
      model: "deepseek-v4-pro",
    });
    expect(companion.aiModel.value).toBe("deepseek-v4-pro");
    expect(companion.contextUsage.value).toMatchObject({
      usedTokens: 1000,
      limitTokens: 500000,
      ratio: 0.002,
    });
    await expect(companion.changeModel("deepseek-v4-pro")).resolves.toBe(true);
    expect(mockedSaveSetting).toHaveBeenCalledTimes(1);
  });

  it("moves the compaction line with the window when it is a token count", async () => {
    mockedSession.mockResolvedValue(
      session({
        contextUsage: {
          usedTokens: 1000,
          limitTokens: 1000000,
          ratio: 0.001,
          compactRatio: 0.064,
          compactTokens: 64000,
          estimated: false,
        },
      })
    );
    mockedSaveSetting.mockResolvedValue({ model: "deepseek-v4-pro", models });
    const { companion } = setup();
    await flush();

    await expect(companion.changeModel("deepseek-v4-pro")).resolves.toBe(true);

    expect(companion.contextUsage.value).toMatchObject({
      limitTokens: 500000,
      compactTokens: 64000,
      compactRatio: 0.128,
    });
  });

  it("keeps the line at the ratio when auto-compaction is off", async () => {
    mockedSession.mockResolvedValue(
      session({
        contextUsage: {
          usedTokens: 1000,
          limitTokens: 1000000,
          ratio: 0.001,
          compactRatio: 0.8,
          compactTokens: null,
          estimated: false,
        },
      })
    );
    mockedSaveSetting.mockResolvedValue({ model: "deepseek-v4-pro", models });
    const { companion } = setup();
    await flush();

    await expect(companion.changeModel("deepseek-v4-pro")).resolves.toBe(true);

    expect(companion.contextUsage.value).toMatchObject({
      limitTokens: 500000,
      compactRatio: 0.8,
    });
  });

  it("shows how far the compaction got before the reply starts", async () => {
    const seen: unknown[] = [];
    const { companion } = setup();
    await flush();
    mockedStream.mockImplementationOnce(
      async (
        _path: string,
        _body: unknown,
        handlers: CompanionStreamHandlers
      ) => {
        handlers.onCompacting?.(0, 3);
        seen.push(companion.streaming.value?.compacting);
        handlers.onCompacting?.(2, 3);
        seen.push(companion.streaming.value?.compacting);
        handlers.onDelta?.("好");
        seen.push(companion.streaming.value?.compacting);
        return {
          messageId: "40",
          hintLevel: 0,
          contextUsage: session().contextUsage,
          compacted: true,
        };
      }
    );

    await companion.send("继续");

    expect(seen).toEqual([{ done: 0, total: 3 }, { done: 2, total: 3 }, null]);
  });

  it("compacts by stream and keeps the progress while it runs", async () => {
    const seen: unknown[] = [];
    const { companion } = setup();
    await flush();
    mockedStream.mockImplementationOnce(
      async (
        _path: string,
        _body: unknown,
        handlers: CompanionStreamHandlers
      ) => {
        handlers.onCompacting?.(1, 2);
        seen.push(companion.compactProgress.value);
        return { compacted: false, contextUsage: session().contextUsage };
      }
    );

    const result = await companion.compact();

    expect(mockedStream).toHaveBeenCalledWith(
      "/companion/compact/stream",
      { conversationId: "50" },
      expect.anything(),
      expect.anything()
    );
    expect(result).toMatchObject({ compacted: false });
    expect(seen).toEqual([{ done: 1, total: 2 }]);
    expect(companion.compactProgress.value).toBeNull();
    expect(companion.busy.value).toBeNull();
  });

  it("still chats when the AI setting can't be loaded", async () => {
    mockedGetSetting.mockRejectedValue(new Error("offline"));
    const { companion } = setup();
    await flush();

    expect(companion.conversationId.value).toBe("50");
    expect(companion.aiModels.value).toEqual([]);
    expect(companion.lastError.value).toBe("");
  });

  it("splits a model's display name into the composer's labels", () => {
    expect(toModelChoice(models[0])).toEqual({
      value: "deepseek-flash",
      title: "DeepSeek Flash",
      description: "快、便宜",
      short: "Flash",
    });
    expect(
      toModelChoice({ id: "m", displayName: "Other", contextWindow: 1 })
    ).toEqual({ value: "m", title: "Other", description: "", short: "Other" });
  });

  it("starts a new conversation only when the current one has messages", async () => {
    const { companion } = setup();
    await flush();

    await expect(companion.startConversation()).resolves.toBe(false);
    expect(mockedStart).not.toHaveBeenCalled();

    mockedStream.mockResolvedValue({
      messageId: "23",
      hintLevel: 0,
      contextUsage: session().contextUsage,
      compacted: false,
    });
    await companion.send("先聊一句");
    mockedStart.mockResolvedValue(session({ conversationId: "51" }));

    await expect(companion.startConversation()).resolves.toBe(true);

    expect(mockedStart).toHaveBeenCalledWith("7");
    expect(companion.conversationId.value).toBe("51");
    expect(companion.messages.value).toEqual([]);
  });

  it("deletes a conversation and switches away when it was the current one", async () => {
    const mockedDelete = deleteCompanionConversation as Mock;
    mockedSession.mockResolvedValue(
      session({
        messages: [{ id: "1", role: "user", type: "chat", content: "在吗" }],
      })
    );
    mockedDelete.mockResolvedValue(
      session({ conversationId: "61", messages: [] })
    );
    const { companion } = setup();
    await flush();
    companion.conversations.value = [
      { id: "50", messageCount: 1, active: true },
      { id: "61", messageCount: 3, active: false },
    ];

    await expect(companion.deleteConversation("50")).resolves.toBe(true);

    expect(mockedDelete).toHaveBeenCalledWith("50");
    expect(companion.conversationId.value).toBe("61");
    expect(companion.messages.value).toEqual([]);
    expect(companion.conversations.value.map((item) => item.id)).toEqual([
      "61",
    ]);
    expect(companion.busy.value).toBeNull();

    // 删别的对话：当前这段不动
    mockedDelete.mockResolvedValue(session({ conversationId: "61" }));
    companion.conversations.value = [
      { id: "61", messageCount: 3, active: true },
      { id: "70", messageCount: 2, active: false },
    ];
    await companion.deleteConversation("70");
    expect(companion.conversationId.value).toBe("61");
    expect(companion.conversations.value.map((item) => item.id)).toEqual([
      "61",
    ]);
  });

  it("switches to an earlier conversation and shows its messages", async () => {
    mockedSwitch.mockResolvedValue(
      session({
        conversationId: "49",
        messages: [
          { id: "1", role: "user", type: "chat", content: "上次的问题" },
        ],
      })
    );
    const { companion } = setup();
    await flush();

    await companion.switchConversation("49");

    expect(mockedSwitch).toHaveBeenCalledWith("49");
    expect(companion.conversationId.value).toBe("49");
    expect(companion.messages.value[0].content).toBe("上次的问题");
  });

  it("reacts to a judged submission once and speaks through the bubble", async () => {
    mockedReact.mockResolvedValue({
      messageId: "40",
      submissionId: "100",
      mood: "encouraging",
      moodIntensity: 2,
      conversationId: "50",
      message: "编译过了，进步！",
      fallback: false,
    });
    const { companion } = setup();
    await flush();

    await companion.onJudged({ id: "100", status: 2, tone: "failed" });
    await companion.onJudged({ id: "100", status: 2, tone: "failed" });

    expect(companion.pet.mood).toBe("encouraging");
    expect(companion.pet.intensity).toBe(2);
    expect(companion.pet.bubble).toBe("编译过了，进步！");
    expect(
      companion.messages.value.filter((item) => item.type === "reaction")
    ).toHaveLength(1);
  });

  it("only plays the instant mood when 提交后点评 is off", async () => {
    mockedGetSetting.mockResolvedValue({
      model: "deepseek-flash",
      models,
      submitReaction: false,
    });
    const { companion } = setup();
    await flush();

    await companion.onJudged({ id: "102", status: 2, tone: "failed" });

    expect(mockedReact).not.toHaveBeenCalled();
    expect(companion.pet.mood).toBe("thoughtful");
    expect(companion.pet.bubble).toBe("");
    expect(companion.messages.value).toEqual([]);
  });

  it("says nothing when the backend has 提交后点评 off", async () => {
    // 设置还没拿到（或在别的标签页刚关掉）：后端返回 null
    mockedReact.mockResolvedValue(null);
    const { companion } = setup();
    await flush();

    await companion.onJudged({ id: "103", status: 2, tone: "passed" });

    expect(mockedReact).toHaveBeenCalledWith("103");
    expect(companion.pet.mood).toBe("excited");
    expect(companion.pet.bubble).toBe("");
    expect(companion.messages.value).toEqual([]);
  });

  it("does not insert a reaction recorded in another conversation", async () => {
    mockedReact.mockResolvedValue({
      messageId: "41",
      submissionId: "101",
      mood: "proud",
      moodIntensity: 1,
      conversationId: "49",
      message: "过了！",
      fallback: false,
    });
    const { companion } = setup();
    await flush();

    await companion.onJudged({ id: "101", status: 2, tone: "passed" });

    expect(companion.pet.bubble).toBe("过了！");
    expect(companion.messages.value).toEqual([]);
  });

  it("resets when switching to another question", async () => {
    const { companion, id } = setup();
    await flush();
    companion.openPanel();
    mockedSession.mockResolvedValue(session({ questionId: "8", hintLevel: 2 }));

    id.value = "8";
    await flush();

    expect(mockedSession).toHaveBeenLastCalledWith("8");
    expect(companion.level.value).toBe(2);
    expect(companion.panelOpen.value).toBe(true);
  });
});
