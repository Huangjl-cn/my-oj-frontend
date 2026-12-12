import axios from "axios";

import {
  CompanionControllerService,
  NoteProposal as NoteProposalVO,
  OpenAPI,
} from "../../generated";
import { ApiId, toGeneratedApiId } from "@/services/apiId";

/**
 * AI 陪练的接口与类型。后端接口说明见后端仓库 docs/frontend/ai-companion.md。
 * 后端的 Long 序列化成字符串，ID 一律用 ApiId。
 */

export type HintMode = "guided" | "direct";

/** 思考强度（DeepSeek 的 reasoning_effort）：聊天、提示、压缩上下文都按它 */
export type ThinkingEffort = "none" | "low" | "high" | "max";

export const THINKING_OPTIONS: {
  value: ThinkingEffort;
  title: string;
  description: string;
}[] = [
  { value: "none", title: "不思考", description: "最快" },
  { value: "low", title: "低", description: "快，够用" },
  { value: "high", title: "高", description: "更准，慢一点" },
  { value: "max", title: "最高", description: "最准，最慢" },
];

export const DEFAULT_THINKING: ThinkingEffort = "low";

export const normalizeThinking = (value?: string | null): ThinkingEffort =>
  THINKING_OPTIONS.find((option) => option.value === value)?.value ??
  DEFAULT_THINKING;
export type CompanionRole = "user" | "assistant";
export type CompanionMessageType =
  | "chat"
  | "hint"
  | "reaction"
  | "solution"
  | "compaction";
export type CompanionMood =
  | "excited"
  | "proud"
  | "surprised"
  | "thoughtful"
  | "sympathetic"
  | "encouraging"
  | "playful"
  | "nervous"
  | "confused";

export interface HintStep {
  level: number;
  title: string;
  /** 会说到哪 */
  description: string;
  /** 能帮你改代码到哪 */
  codeScope: string;
}

/** 用户要的超出了当前档位：建议调到哪一档（只在当次回答里给，不存） */
export interface LevelSuggestion {
  level: number;
  title: string;
  /** 要做的事，如「写解题逻辑」 */
  reason: string;
}

export interface ContextUsage {
  usedTokens: number;
  limitTokens: number;
  ratio: number;
  compactRatio: number;
  /** 到多少 token 自动压缩；关了自动压缩（只在快满时压）或旧后端时没有，按 compactRatio 算 */
  compactTokens?: number | null;
  estimated: boolean;
}

export interface CodeEdit {
  kind: "replace" | "rewrite";
  oldText?: string | null;
  newText: string;
  startLine: number;
  reason?: string | null;
  /** 按整行比较的结果（原样，用 normalizeLineDiff 解析）；旧消息里没有 */
  diff?: unknown;
}

/** 用户选中代码后提问时引用的那一段，行号从 1 开始 */
export interface CodeQuote {
  startLine: number;
  endLine: number;
  code: string;
}

/** 用户对代码修改的决定，pending 是还没处理 */
export type CodeEditDecision = "pending" | "accepted" | "rejected";

export interface CodeEditProposal {
  baseHash: string;
  edits: CodeEdit[];
  resultCode: string;
  /** 旧消息里没有 */
  status?: CodeEditDecision | null;
}

export interface CompanionMessage {
  id: ApiId;
  role: CompanionRole;
  type: CompanionMessageType;
  hintLevel?: number | null;
  mood?: CompanionMood | null;
  moodIntensity?: number | null;
  submissionId?: ApiId | null;
  content: string;
  /** 鸭鸭这条回答的思考过程，没开思考时为空 */
  thinking?: string | null;
  /** 思考用了多久（只有这次打开页面时流式收到的才有） */
  thinkingMs?: number | null;
  quote?: CodeQuote | null;
  codeEdits?: CodeEditProposal | null;
  /** 鸭鸭的笔记提议（原样，用 normalizeNoteProposals 解析），下标就是应用时的 index */
  noteEdits?: NoteProposalVO[] | null;
  createTime?: string;
}

export interface CompanionSession {
  questionId: ApiId;
  /**
   * 当前对话，聊天、提示、看答案、压缩上下文都带上它。为空：这道题还没有对话（取会话不会建），
   * 第一次说话前 useCompanion 先开一段
   */
  conversationId: ApiId | null;
  /** 提示档位：0 不插手 / 1 搭把手 / 2 手把手 / 3 看过答案 */
  hintLevel: number;
  effectiveLevel: number;
  hintMode: HintMode;
  /** 思考强度，旧后端没有这个字段时按默认 */
  thinkingEffort?: ThinkingEffort | null;
  /** 各档的名字和说明，下标即档位，最后一档是看答案 */
  hintSteps: HintStep[];
  canCallModel: boolean;
  mockMode: boolean;
  personaName: string;
  contextUsage: ContextUsage;
  messages: CompanionMessage[];
  hasMoreMessages: boolean;
}

export interface CompanionReaction {
  messageId: ApiId;
  submissionId: ApiId;
  mood: CompanionMood;
  moodIntensity: number;
  /** 反应记在哪段对话里 */
  conversationId: ApiId;
  message: string;
  fallback: boolean;
}

export interface CompanionHint {
  messageId: ApiId;
  hintLevel: number;
  stepTitle: string;
  message: string;
  /** 这条提示的思考过程 */
  thinking?: string | null;
  codeEdits?: CodeEditProposal | null;
  contextUsage: ContextUsage;
  /** 这一档能说的都说过了：建议调到下一档 */
  levelSuggestion?: LevelSuggestion | null;
}

export interface CompanionHintState {
  questionId: ApiId;
  hintLevel: number;
  effectiveLevel: number;
}

export interface CompanionConversation {
  id: ApiId;
  /** 第一次提问的开头，还没提问时为空 */
  title?: string | null;
  messageCount: number;
  active: boolean;
  createTime?: string;
  updateTime?: string;
}

export interface CompanionCompaction {
  compacted: boolean;
  messageId?: ApiId | null;
  note?: string | null;
  compactedRounds?: number | null;
  keptRounds?: number | null;
  contextUsage: ContextUsage;
}

export interface CompanionStreamDone {
  messageId: ApiId;
  hintLevel: number;
  contextUsage: ContextUsage;
  compacted: boolean;
  /** 用户要的超出了当前档位：建议调到哪一档 */
  levelSuggestion?: LevelSuggestion | null;
}

/** 编辑器当前状态，行号从 1 开始，没有选区时不传选区 */
export interface CodeSnapshot {
  code: string;
  language: string;
  cursorLine?: number;
  selectionStartLine?: number;
  selectionEndLine?: number;
}

export interface AiModelOption {
  id: string;
  displayName: string;
  contextWindow: number;
}

/** 输入框下面「换模型」的一项：title、description 拆自显示名，short 放在按钮上 */
export interface ModelChoice {
  value: string;
  title: string;
  description: string;
  short: string;
}

/** 「DeepSeek Flash（快、便宜）」→ 名字「DeepSeek Flash」、说明「快、便宜」、短名「Flash」 */
export const toModelChoice = (option: AiModelOption): ModelChoice => {
  const name = option.displayName?.trim() || option.id;
  const match = /^(.+?)\s*[（(]([^（()）]*)[)）]$/.exec(name);
  const title = match ? match[1].trim() : name;
  return {
    value: option.id,
    title,
    description: match ? match[2].trim() : "",
    short: title.replace(/^DeepSeek\s+/i, "") || title,
  };
};

export interface AiSetting {
  provider: string;
  keyConfigured: boolean;
  keyHint?: string | null;
  model: string;
  models: AiModelOption[];
  hintMode: HintMode;
  thinkingEffort?: ThinkingEffort | null;
  /** 提交后点评，默认开；关了判完题不调 /companion/react */
  submitReaction?: boolean | null;
  /** 自动压缩上下文，默认开（到 64K 就压）；关了快满（80%）才压。旧后端没有 */
  autoCompact?: boolean | null;
  mockMode: boolean;
}

export interface AiSettingSaveRequest {
  apiKey?: string;
  model?: string;
  hintMode?: HintMode;
  thinkingEffort?: ThinkingEffort;
  submitReaction?: boolean;
  autoCompact?: boolean;
}

export const COMPANION_ERROR_CODE = {
  NOT_LOGIN: 40100,
  KEY_NOT_CONFIGURED: 40020,
  KEY_INVALID: 40021,
  BALANCE_INSUFFICIENT: 40022,
  BUSY: 42900,
  RATE_LIMITED: 42901,
  UPSTREAM: 50020,
} as const;

/** 网络异常、连接中断等没有业务码的错误 */
export const COMPANION_NETWORK_ERROR = -1;

export class CompanionApiError extends Error {
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = "CompanionApiError";
    this.code = code;
  }
}

export const isKeyProblem = (error: unknown) =>
  error instanceof CompanionApiError &&
  (error.code === COMPANION_ERROR_CODE.KEY_NOT_CONFIGURED ||
    error.code === COMPANION_ERROR_CODE.KEY_INVALID);

export const toCompanionError = (error: unknown): CompanionApiError => {
  if (error instanceof CompanionApiError) return error;
  return new CompanionApiError(
    COMPANION_NETWORK_ERROR,
    "网络有点问题，稍后再试试"
  );
};

interface BaseResponse<T> {
  code: number;
  data: T;
  message?: string;
}

export const apiUrl = (path: string) => `${OpenAPI.BASE}${path}`;

const unwrap = async <T>(
  request: Promise<{ data: BaseResponse<T> }>
): Promise<T> => {
  let body: BaseResponse<T>;
  try {
    body = (await request).data;
  } catch (error) {
    const response = (error as { response?: { data?: BaseResponse<T> } })
      .response;
    if (response?.data?.code != null) {
      throw new CompanionApiError(
        response.data.code,
        response.data.message || "请求失败"
      );
    }
    throw toCompanionError(error);
  }
  if (body?.code === 0) return body.data;
  throw new CompanionApiError(
    body?.code ?? COMPANION_NETWORK_ERROR,
    body?.message || "请求失败"
  );
};

export const getCompanionSession = (questionId: ApiId) =>
  unwrap<CompanionSession>(
    axios.get(apiUrl("/companion/session"), { params: { questionId } })
  );

export const listCompanionMessages = (conversationId: ApiId, beforeId: ApiId) =>
  unwrap<CompanionMessage[]>(
    axios.get(apiUrl("/companion/messages"), {
      params: { conversationId, beforeId },
    })
  );

export const listCompanionConversations = (questionId: ApiId) =>
  unwrap<CompanionConversation[]>(
    axios.get(apiUrl("/companion/conversations"), { params: { questionId } })
  );

/** 开一段新对话（当前对话还没有消息时沿用它），返回切换后的会话 */
export const startCompanionConversation = (questionId: ApiId) =>
  unwrap<CompanionSession>(
    axios.post(apiUrl("/companion/conversation"), { questionId })
  );

export const switchCompanionConversation = (conversationId: ApiId) =>
  unwrap<CompanionSession>(
    axios.put(apiUrl("/companion/conversation/active"), { conversationId })
  );

/**
 * 删除一段对话（消息、记忆、轨迹一起删，找不回来），返回删完后的会话：删的是当前对话时已经换成另一段。
 * 新接口按约定用生成的客户端。
 */
export const deleteCompanionConversation = async (conversationId: ApiId) => {
  let body: { code?: number; data?: unknown; message?: string };
  try {
    body = await CompanionControllerService.deleteConversation({
      conversationId: toGeneratedApiId(conversationId),
    });
  } catch (error) {
    throw toCompanionError(error);
  }
  if (body?.code === 0 && body.data) return body.data as CompanionSession;
  throw new CompanionApiError(
    body?.code ?? COMPANION_NETWORK_ERROR,
    body?.message || "删除失败"
  );
};

/** 记下对一条代码修改的决定（代码由前端写进编辑器），返回改完的建议 */
export const decideCodeEdit = async (
  messageId: ApiId,
  decision: Exclude<CodeEditDecision, "pending">
) => {
  let body: { code?: number; data?: unknown; message?: string };
  try {
    body = await CompanionControllerService.decideCodeEdit({
      messageId: toGeneratedApiId(messageId),
      decision,
    });
  } catch (error) {
    throw toCompanionError(error);
  }
  if (body?.code === 0 && body.data) return body.data as CodeEditProposal;
  throw new CompanionApiError(
    body?.code ?? COMPANION_NETWORK_ERROR,
    body?.message || "没有记上"
  );
};

/** 关了提交后点评时后端返回 null */
export const reactToSubmission = (submissionId: ApiId) =>
  unwrap<CompanionReaction | null>(
    axios.post(apiUrl("/companion/react"), { submissionId })
  );

/** 按当前档位要一条提示，不改变档位 */
export const requestHint = (conversationId: ApiId, snapshot: CodeSnapshot) =>
  unwrap<CompanionHint>(
    axios.post(apiUrl("/companion/hint"), { conversationId, snapshot })
  );

export const setHintLevel = (questionId: ApiId, level: number) =>
  unwrap<CompanionHintState>(
    axios.put(apiUrl("/companion/level"), { questionId, level })
  );

export const compactCompanionMemory = (conversationId: ApiId) =>
  unwrap<CompanionCompaction>(
    axios.post(apiUrl("/companion/compact"), { conversationId })
  );

export const getAiSetting = () =>
  unwrap<AiSetting>(axios.get(apiUrl("/ai/setting")));

/**
 * 做题页每换一道题都要用 AI 设置（模型、提交后点评开关）：留一份，5 分钟内不再取；
 * 自己改了直接换成新的，换账号时 forgetAiSetting 清掉
 */
const AI_SETTING_TTL = 5 * 60 * 1000;
let cachedAiSetting: { value: Promise<AiSetting>; at: number } | undefined;

const rememberAiSetting = (setting: AiSetting) => {
  cachedAiSetting = { value: Promise.resolve(setting), at: Date.now() };
  return setting;
};

export const getCachedAiSetting = () => {
  if (!cachedAiSetting || Date.now() - cachedAiSetting.at > AI_SETTING_TTL) {
    const value = getAiSetting();
    cachedAiSetting = { value, at: Date.now() };
    // 取失败了不留着，下次再取
    value.catch(() => {
      if (cachedAiSetting?.value === value) cachedAiSetting = undefined;
    });
  }
  return cachedAiSetting.value;
};

export const forgetAiSetting = () => {
  cachedAiSetting = undefined;
};

export const saveAiSetting = (request: AiSettingSaveRequest) =>
  unwrap<AiSetting>(axios.put(apiUrl("/ai/setting"), request)).then(
    rememberAiSetting
  );

export const deleteAiKey = () =>
  unwrap<AiSetting>(axios.delete(apiUrl("/ai/setting/key"))).then(
    rememberAiSetting
  );

/** 面向用户的错误提示 */
export const describeCompanionError = (error: unknown) => {
  const { code, message } = toCompanionError(error);
  switch (code) {
    case COMPANION_ERROR_CODE.KEY_NOT_CONFIGURED:
      return "还没有配置 DeepSeek API Key，先去设置里填一下";
    case COMPANION_ERROR_CODE.KEY_INVALID:
      return "API Key 无效，去设置里重新填一个";
    case COMPANION_ERROR_CODE.BALANCE_INSUFFICIENT:
      return "DeepSeek 账户余额不足，充值后再来";
    case COMPANION_ERROR_CODE.BUSY:
      return "上一条还在处理，稍等一下";
    case COMPANION_ERROR_CODE.RATE_LIMITED:
      return "DeepSeek 有点忙，稍后再试";
    default:
      return message || "出了点问题，稍后再试";
  }
};
