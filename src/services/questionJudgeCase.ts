import {
  JudgeCaseConfig,
  QuestionControllerService,
  SupportedJudgeTypeVO,
} from "../../generated";

export type JudgeTypeOption = {
  value: string;
  text: string;
  category: string;
  dimensions: number;
  elementType?: string;
};

export type JudgeParameterDraft = {
  key: string;
  name: string;
  type: string;
};

/** 一道题的输入参数和输出类型（用例本身见 useJudgeCases） */
export type JudgeCaseConfigDraft = {
  inputDefinitions: JudgeParameterDraft[];
  outputDefinition: { type: string };
};

export class JudgeCaseServiceError extends Error {
  constructor(message: string, public readonly code?: number) {
    super(message);
    this.name = "JudgeCaseServiceError";
  }
}

let draftKey = 0;

const createDraftKey = (prefix: string) => `${prefix}-${++draftKey}`;

const requireText = (value: string | undefined, field: string) => {
  const normalized = value?.trim();
  if (!normalized) {
    throw new JudgeCaseServiceError(`判题类型配置缺少 ${field}`);
  }
  return normalized;
};

export const normalizeJudgeTypeOptions = (
  types?: SupportedJudgeTypeVO[]
): JudgeTypeOption[] => {
  if (!types?.length) {
    throw new JudgeCaseServiceError("后端未配置支持的判题值类型");
  }

  const values = new Set<string>();
  return types.map((type) => {
    const value = requireText(type.value, "value");
    const text = requireText(type.text, "text");
    const category = requireText(type.category, "category");
    const dimensions = type.dimensions;
    if (!Number.isInteger(dimensions) || dimensions == null || dimensions < 0) {
      throw new JudgeCaseServiceError(`判题类型 ${value} 的维度无效`);
    }
    if (values.has(value)) {
      throw new JudgeCaseServiceError(`后端返回了重复判题类型：${value}`);
    }
    values.add(value);
    return {
      value,
      text,
      category,
      dimensions,
      elementType: type.elementType?.trim() || undefined,
    };
  });
};

let judgeTypeOptionsRequest: Promise<JudgeTypeOption[]> | undefined;

export const getSupportedJudgeTypeOptions = () => {
  if (!judgeTypeOptionsRequest) {
    judgeTypeOptionsRequest = QuestionControllerService.getSupportedJudgeTypes()
      .then((response) => {
        if (response.code !== 0) {
          throw new JudgeCaseServiceError(
            response.message || "加载判题值类型失败",
            response.code
          );
        }
        return normalizeJudgeTypeOptions(response.data);
      })
      .catch((error) => {
        judgeTypeOptionsRequest = undefined;
        throw error;
      });
  }
  return judgeTypeOptionsRequest;
};

export const getJudgeTypeOption = (type: string, options: JudgeTypeOption[]) =>
  options.find(({ value }) => value === type);

export const createJudgeParameterDraft = (
  name: string,
  type: string
): JudgeParameterDraft => ({
  key: createDraftKey("parameter"),
  name,
  type,
});

export const createDefaultJudgeCaseConfig = (
  options: JudgeTypeOption[]
): JudgeCaseConfigDraft => {
  const type = options[0]?.value || "";
  return {
    inputDefinitions: [createJudgeParameterDraft("arg1", type)],
    outputDefinition: { type },
  };
};

export const createJudgeCaseConfigDraft = (
  config: JudgeCaseConfig | undefined,
  options: JudgeTypeOption[]
): JudgeCaseConfigDraft => {
  if (!config) return createDefaultJudgeCaseConfig(options);
  const fallbackType = options[0]?.value || "";
  return {
    inputDefinitions: (config.inputDefinitions ?? []).map(
      (definition, index) => ({
        key: createDraftKey("parameter"),
        name: definition.name ?? `arg${index + 1}`,
        type: definition.type ?? fallbackType,
      })
    ),
    outputDefinition: { type: config.outputDefinition?.type ?? fallbackType },
  };
};

/** 检查参数名和类型，返回第一个问题 */
export const validateJudgeDefinitions = (
  config: JudgeCaseConfigDraft,
  options: JudgeTypeOption[]
): string | undefined => {
  if (!config.inputDefinitions.length) return "至少要有一个输入参数";
  const names = config.inputDefinitions.map(({ name }) => name.trim());
  if (names.some((name) => !name)) return "参数名不能为空";
  if (new Set(names).size !== names.length) return "参数名不能重复";
  if (
    config.inputDefinitions.some(
      ({ type }) => !getJudgeTypeOption(type, options)
    ) ||
    !getJudgeTypeOption(config.outputDefinition.type, options)
  ) {
    return "有不支持的类型";
  }
  return undefined;
};

export const buildJudgeCaseConfig = (
  config: JudgeCaseConfigDraft
): JudgeCaseConfig => ({
  inputDefinitions: config.inputDefinitions.map(({ name, type }) => ({
    name: name.trim(),
    type,
  })),
  outputDefinition: { type: config.outputDefinition.type },
});
