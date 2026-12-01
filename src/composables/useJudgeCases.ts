import message from "@arco-design/web-vue/es/message";
import { computed, reactive, ref } from "vue";

import { ApiId, toGeneratedApiId } from "@/services/apiId";
import {
  downloadBlob,
  makeZipBytes,
  CaseFilePair,
  TextFile,
} from "@/services/judgeCaseFiles";
import {
  BIG_TEXT_CHARS,
  checkJudgeValue,
  composeInput,
  defaultValueText,
  minifyJson,
  splitInputLines,
  ValueCheck,
} from "@/services/judgeCaseText";
import { JudgeTypeOption } from "@/services/questionJudgeCase";
import {
  JudgeCaseConfig,
  JudgeConfig,
  QuestionJudgeCaseControllerService,
  QuestionJudgeCaseSaveRequest,
  QuestionJudgeCaseVO,
  StandardRunCaseResult,
} from "../../generated";

export type InputSource = "manual" | "upload";
export type OutputSource = "" | "manual" | "upload" | "standard";

export const SOURCE_LABELS: Record<string, string> = {
  manual: "手填",
  upload: "上传",
  standard: "标程",
};

/** 出题页上的一个用例 */
export interface JudgeCaseItem {
  /** 页面上的标识 */
  key: string;
  /** 已保存的用例 id */
  id?: ApiId;
  /** 每个参数一段文本；大用例没加载时为空 */
  values: string[];
  expected: string;
  /** 输入、预期输出的全文在不在页面上（大用例一开始只有开头一段） */
  inputLoaded: boolean;
  outputLoaded: boolean;
  inputPreview: string;
  outputPreview: string;
  /** 没加载时的字节数 */
  inputBytes: number;
  outputBytes: number;
  inputSource: InputSource;
  outputSource: OutputSource;
  /** 打开页面后改过，保存时要带内容 */
  inputDirty: boolean;
  outputDirty: boolean;
  /** 每改一次加一，用来判断校验结果还算不算数 */
  inVer: number;
  outVer: number;
  checks: ValueCheck[];
  expectedCheck: ValueCheck;
  verify: { ok: boolean; stdOut?: string; signature: string } | null;
  runError: { message: string; signature: string } | null;
  /** 上传的文件行数不对 */
  fileError: string;
  running: boolean;
  loading: boolean;
}

export type CaseStatusLevel =
  | "ok"
  | "error"
  | "warn"
  | "idle"
  | "running"
  | "loading";

export type CaseStatus = {
  level: CaseStatusLevel;
  text: string;
  detail?: string;
};

type Options = {
  /** 已有题目的 id，新建时为空 */
  questionId: () => ApiId | undefined;
  /** 页面上当前的参数定义和输出类型 */
  definitions: () => JudgeCaseConfig;
  judgeConfig: () => JudgeConfig | undefined;
  types: () => JudgeTypeOption[];
};

let keySeed = 0;
const nextKey = () => `case-${++keySeed}`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const errorText = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

export const useJudgeCases = (options: Options) => {
  const items = ref<JudgeCaseItem[]>([]);
  /** 标程；version 每改一次加一，之前的校验结果就作废 */
  const standard = reactive({ language: "", code: "", version: 0 });
  const run = reactive({
    active: false,
    /** 点了之后、拿到任务之前：正在把用例交给后端 */
    starting: false,
    /** 这次要上传的用例内容有多大（没保存的用例要带内容） */
    uploadBytes: 0,
    mode: "" as "" | "generate" | "verify",
    finished: 0,
    total: 0,
  });
  /** 进行中的操作，进行中再点一律忽略 */
  const busy = reactive({
    copying: false,
    downloading: false,
    loadingAll: false,
  });
  const lastRun = ref("");
  /** 打开页面后用例或标程有没有动过（新建页离开时确认用） */
  const touched = ref(false);
  let disposed = false;

  const parameters = () => options.definitions().inputDefinitions ?? [];
  const outputType = () => options.definitions().outputDefinition?.type ?? "";
  const inputSignature = (item: JudgeCaseItem) =>
    `${item.inVer}:${standard.version}`;
  const fullSignature = (item: JudgeCaseItem) =>
    `${item.inVer}:${item.outVer}:${standard.version}`;

  const recheck = (item: JudgeCaseItem) => {
    const types = options.types();
    item.checks = item.inputLoaded
      ? parameters().map((parameter, index) =>
          checkJudgeValue(item.values[index] ?? "", parameter.type ?? "", types)
        )
      : [];
    item.expectedCheck = item.outputLoaded
      ? checkJudgeValue(item.expected, outputType(), types)
      : { state: "ok", message: "", size: item.outputBytes };
  };

  const createItem = (fields: Partial<JudgeCaseItem>): JudgeCaseItem => {
    const item: JudgeCaseItem = {
      key: nextKey(),
      values: [],
      expected: "",
      inputLoaded: true,
      outputLoaded: true,
      inputPreview: "",
      outputPreview: "",
      inputBytes: 0,
      outputBytes: 0,
      inputSource: "manual",
      outputSource: "",
      inputDirty: true,
      outputDirty: true,
      inVer: 0,
      outVer: 0,
      checks: [],
      expectedCheck: { state: "empty", message: "还没填", size: 0 },
      verify: null,
      runError: null,
      fileError: "",
      running: false,
      loading: false,
      ...fields,
    };
    recheck(item);
    return item;
  };

  const inputValid = (item: JudgeCaseItem) =>
    !item.fileError &&
    (!item.inputLoaded ||
      (item.checks.length === parameters().length &&
        item.checks.every((check) => check.state === "ok")));

  const hasExpected = (item: JudgeCaseItem) =>
    !item.outputLoaded || item.expectedCheck.state === "ok";

  const statusOf = (item: JudgeCaseItem): CaseStatus => {
    if (item.running) return { level: "running", text: "标程运行中" };
    if (item.loading) return { level: "loading", text: "加载中" };
    if (item.fileError) return { level: "error", text: item.fileError };
    const bad = item.checks.findIndex((check) => check.state !== "ok");
    if (bad >= 0) {
      const name = parameters()[bad]?.name || `参数 ${bad + 1}`;
      const check = item.checks[bad];
      return {
        level: "error",
        text:
          check.state === "empty"
            ? `${name} 还没填`
            : `${name}：${check.message}`,
      };
    }
    if (item.inputLoaded && item.checks.length !== parameters().length) {
      return { level: "error", text: "输入和参数个数对不上" };
    }
    if (item.runError && item.runError.signature === inputSignature(item)) {
      return { level: "error", text: `标程${item.runError.message}` };
    }
    if (item.expectedCheck.state === "empty") {
      return { level: "warn", text: "待生成" };
    }
    if (item.expectedCheck.state === "error") {
      return {
        level: "error",
        text: `预期输出：${item.expectedCheck.message}`,
      };
    }
    if (item.verify && item.verify.signature === fullSignature(item)) {
      return item.verify.ok
        ? { level: "ok", text: "与标程一致" }
        : {
            level: "error",
            text: "与标程不一致",
            detail: item.verify.stdOut
              ? `标程输出 ${item.verify.stdOut.slice(0, 40)}${
                  item.verify.stdOut.length > 40 ? "…" : ""
                }`
              : undefined,
          };
    }
    return { level: "idle", text: "未校验" };
  };

  const isProblem = (status: CaseStatus) =>
    status.level === "error" || status.level === "warn";

  /** 输入的大小：加载了的按各参数相加，没加载的用存的字节数 */
  const inputSize = (item: JudgeCaseItem) =>
    item.inputLoaded
      ? item.checks.reduce((sum, check) => sum + check.size, 0)
      : item.inputBytes;

  const summary = computed(() => {
    let ok = 0;
    let idle = 0;
    let pending = 0;
    let bad = 0;
    let size = 0;
    for (const item of items.value) {
      const level = statusOf(item).level;
      if (level === "ok") ok++;
      else if (level === "warn") pending++;
      else if (level === "error") bad++;
      else idle++;
      size +=
        inputSize(item) +
        (item.outputLoaded ? item.expectedCheck.size : item.outputBytes);
    }
    return { total: items.value.length, ok, idle, pending, bad, size };
  });

  // ===== 加载 =====

  const load = (vos: QuestionJudgeCaseVO[]) => {
    items.value = vos.map((vo) => {
      const inputLoaded = vo.input != null;
      const outputLoaded = vo.expectedOutput != null;
      const item = createItem({
        id: vo.id == null ? undefined : String(vo.id),
        values: inputLoaded ? splitInputLines(vo.input ?? "") : [],
        expected: vo.expectedOutput ?? "",
        inputLoaded,
        outputLoaded,
        inputPreview: vo.inputPreview ?? "",
        outputPreview: vo.outputPreview ?? "",
        inputBytes: Number(vo.inputBytes ?? 0),
        outputBytes: Number(vo.outputBytes ?? 0),
        inputSource: vo.inputSource === "upload" ? "upload" : "manual",
        outputSource: (vo.outputSource as OutputSource) || "manual",
        inputDirty: false,
        outputDirty: false,
      });
      if (vo.verified) {
        item.verify = { ok: true, signature: fullSignature(item) };
      }
      return item;
    });
    touched.value = false;
  };

  const setStandard = (language: string, code: string) => {
    standard.language = language;
    standard.code = code;
  };

  /** 取大用例的全文 */
  const ensureLoaded = async (item: JudgeCaseItem) => {
    if ((item.inputLoaded && item.outputLoaded) || item.id == null) return true;
    item.loading = true;
    try {
      const res = await QuestionJudgeCaseControllerService.getJudgeCase(
        toGeneratedApiId(item.id)
      );
      if (res.code !== 0 || !res.data) throw new Error(res.message);
      if (!item.inputLoaded) {
        item.values = splitInputLines(res.data.input ?? "");
        item.inputLoaded = true;
      }
      if (!item.outputLoaded) {
        item.expected = res.data.expectedOutput ?? "";
        item.outputLoaded = true;
      }
      recheck(item);
      return true;
    } catch (error) {
      message.error(errorText(error, "加载用例失败"));
      return false;
    } finally {
      item.loading = false;
    }
  };

  const ensureAllLoaded = async () => {
    busy.loadingAll = true;
    try {
      for (const item of items.value) {
        if (!(await ensureLoaded(item))) return false;
      }
      return true;
    } finally {
      busy.loadingAll = false;
    }
  };

  // ===== 编辑 =====

  const markInput = (item: JudgeCaseItem) => {
    item.inputDirty = true;
    item.inVer++;
    item.fileError = "";
    touched.value = true;
  };

  const markOutput = (item: JudgeCaseItem) => {
    item.outputDirty = true;
    item.outVer++;
    touched.value = true;
  };

  /** 改一个参数的值；检查由调用方决定什么时候做（打字时防抖） */
  const setValue = (item: JudgeCaseItem, index: number, text: string) => {
    item.values[index] = text;
    markInput(item);
  };

  const setExpected = (
    item: JudgeCaseItem,
    text: string,
    source: OutputSource = "manual"
  ) => {
    item.expected = text;
    item.outputSource = text.trim() ? source : "";
    markOutput(item);
  };

  const useStandardOutput = (item: JudgeCaseItem) => {
    const output = item.verify?.stdOut;
    if (output == null) return;
    setExpected(item, output, "standard");
    recheck(item);
    item.verify = { ok: true, stdOut: output, signature: fullSignature(item) };
  };

  const addCase = () => {
    const item = createItem({
      values: parameters().map(() => ""),
    });
    items.value.push(item);
    touched.value = true;
    // 返回列表里的响应式对象，改它页面才会更新
    return items.value[items.value.length - 1];
  };

  const copyCase = async (item: JudgeCaseItem) => {
    if (busy.copying) return undefined;
    busy.copying = true;
    try {
      return await copyLoaded(item);
    } finally {
      busy.copying = false;
    }
  };

  const copyLoaded = async (item: JudgeCaseItem) => {
    if (!(await ensureLoaded(item))) return undefined;
    const copy = createItem({
      values: [...item.values],
      expected: item.expected,
      outputSource: item.outputSource,
    });
    const index = items.value.indexOf(item) + 1;
    items.value.splice(index, 0, copy);
    touched.value = true;
    return items.value[index];
  };

  const removeCase = (item: JudgeCaseItem) => {
    const index = items.value.indexOf(item);
    if (index >= 0) items.value.splice(index, 1);
    touched.value = true;
    return index;
  };

  const restoreCase = (item: JudgeCaseItem, index: number) => {
    items.value.splice(Math.min(index, items.value.length), 0, item);
  };

  // ===== 参数定义改了：已有用例跟着调整（调用前先 ensureAllLoaded） =====

  const forEachLoaded = (change: (item: JudgeCaseItem) => void) => {
    for (const item of items.value) {
      change(item);
      markInput(item);
      recheck(item);
    }
  };

  const addParameter = (type: string) => {
    const text = defaultValueText(type, options.types());
    forEachLoaded((item) => item.values.push(text));
  };

  const removeParameter = (index: number) => {
    forEachLoaded((item) => item.values.splice(index, 1));
  };

  const moveParameter = (index: number, target: number) => {
    forEachLoaded((item) => {
      [item.values[index], item.values[target]] = [
        item.values[target],
        item.values[index],
      ];
    });
  };

  /** 类型改了：重新检查，之前和标程的核对作废 */
  const recheckAll = () => {
    standard.version++;
    items.value.forEach(recheck);
  };

  // ===== 上传、下载 =====

  /** 把配好对的文件变成用例；行数不对的照样加进来，标出问题 */
  const importPairs = (pairs: CaseFilePair[], mode: "append" | "replace") => {
    const count = parameters().length;
    const created = pairs.map((pair) => {
      const lines = splitInputLines(pair.input.text);
      const item = createItem({
        values: Array.from({ length: count }, (_, i) => lines[i] ?? ""),
        expected: pair.output ? pair.output.text.trim() : "",
        inputSource: "upload",
        outputSource: pair.output ? "upload" : "",
      });
      if (lines.length !== count) {
        item.fileError = `${pair.input.name.split("/").pop()} 有 ${
          lines.length
        } 行，应为 ${count} 行`;
      }
      return item;
    });
    if (mode === "replace") items.value = created;
    else items.value.push(...created);
    touched.value = true;
    return created.length;
  };

  const caseFiles = (item: JudgeCaseItem, number: number): TextFile[] => {
    const files = [
      { name: `${number}.in`, text: composeInput(item.values) + "\n" },
    ];
    if (item.expected.trim()) {
      files.push({ name: `${number}.out`, text: item.expected.trim() + "\n" });
    }
    return files;
  };

  const downloadZip = (files: TextFile[], filename: string) =>
    downloadBlob(
      new Blob([makeZipBytes(files)], { type: "application/zip" }),
      filename
    );

  const whileDownloading = async (work: () => Promise<void>) => {
    if (busy.downloading) return;
    busy.downloading = true;
    try {
      await work();
    } finally {
      busy.downloading = false;
    }
  };

  const downloadAll = (title: string) =>
    whileDownloading(async () => {
      if (!items.value.length || !(await ensureAllLoaded())) return;
      const files = items.value.flatMap((item, index) =>
        caseFiles(item, index + 1)
      );
      downloadZip(files, `${title || "题目"}-用例.zip`);
    });

  const downloadCase = (item: JudgeCaseItem, title: string) =>
    whileDownloading(async () => {
      if (!(await ensureLoaded(item))) return;
      const number = items.value.indexOf(item) + 1;
      downloadZip(
        caseFiles(item, number),
        `${title || "题目"}-用例${number}.zip`
      );
    });

  // ===== 标程 =====

  const runRequestCase = (
    item: JudgeCaseItem,
    mode: "generate" | "verify"
  ) => ({
    key: item.key,
    id: item.id == null ? undefined : toGeneratedApiId(item.id),
    input:
      item.id == null || item.inputDirty
        ? composeInput(item.values)
        : undefined,
    expectedOutput:
      mode === "verify" && (item.id == null || item.outputDirty)
        ? minifyJson(item.expected.trim())
        : undefined,
  });

  const applyResult = (
    result: StandardRunCaseResult,
    target: { item: JudgeCaseItem; inVer: number; outVer: number },
    mode: "generate" | "verify",
    counts: { done: number; same: number; diff: number; failed: number[] }
  ) => {
    const { item } = target;
    item.running = false;
    // 跑的过程中改过，这次结果作废
    if (item.inVer !== target.inVer) return;
    if (!result.ok) {
      item.runError = {
        message: result.message || "运行失败",
        signature: inputSignature(item),
      };
      counts.failed.push(items.value.indexOf(item) + 1);
      return;
    }
    item.runError = null;
    const output = result.output ?? "";
    if (mode === "generate") {
      setExpected(item, output, "standard");
      item.outputLoaded = true;
      recheck(item);
      item.verify = {
        ok: true,
        stdOut: output,
        signature: fullSignature(item),
      };
      counts.done++;
      return;
    }
    if (result.same == null || item.outVer !== target.outVer) return;
    item.verify = {
      ok: result.same,
      stdOut: output,
      signature: fullSignature(item),
    };
    if (result.same) counts.same++;
    else counts.diff++;
  };

  /**
   * 用标程跑 targets：generate 填预期输出，verify 和已有的核对。
   * 后台任务，每 0.6 秒取一次新结果
   */
  const runStandard = async (
    mode: "generate" | "verify",
    targets: JudgeCaseItem[]
  ) => {
    if (run.active || !targets.length) return;
    if (!standard.language || !standard.code.trim()) {
      message.warning("先写标程");
      return;
    }
    // 点下去马上进入运行中：按钮禁用、显示「提交用例」，再点不会重复触发
    run.active = true;
    run.starting = true;
    run.mode = mode;
    run.finished = 0;
    run.total = targets.length;
    run.uploadBytes = targets.reduce(
      (sum, item) =>
        sum + (item.id == null || item.inputDirty ? inputSize(item) : 0),
      0
    );
    const questionId = options.questionId();
    const snapshots = targets.map((item) => ({
      item,
      inVer: item.inVer,
      outVer: item.outVer,
    }));
    let taskId: string;
    try {
      // 先让页面画出「提交用例」，再整理几 MB 的内容
      await sleep(0);
      const res = await QuestionJudgeCaseControllerService.startStandardRun({
        questionId:
          questionId == null ? undefined : toGeneratedApiId(questionId),
        mode,
        language: standard.language,
        code: standard.code,
        judgeCase: options.definitions(),
        judgeConfig: options.judgeConfig(),
        cases: targets.map((item) => runRequestCase(item, mode)),
      });
      if (res.code !== 0 || !res.data) throw new Error(res.message);
      taskId = res.data;
    } catch (error) {
      run.active = false;
      message.error(errorText(error, "标程运行失败"));
      return;
    } finally {
      run.starting = false;
    }

    targets[0].running = true;
    const byKey = new Map(snapshots.map((target) => [target.item.key, target]));
    const counts = { done: 0, same: 0, diff: 0, failed: [] as number[] };
    let from = 0;
    let failures = 0;
    let failedMessage = "";
    let maxTime = "";
    while (!disposed) {
      await sleep(600);
      if (disposed) break;
      try {
        const res = await QuestionJudgeCaseControllerService.getStandardRun(
          taskId,
          from
        );
        if (res.code !== 0 || !res.data) throw new Error(res.message);
        failures = 0;
        const vo = res.data;
        for (const result of vo.results ?? []) {
          const target = byKey.get(result.key ?? "");
          if (target) applyResult(result, target, mode, counts);
          from++;
        }
        run.finished = from;
        if (vo.maxTime != null) maxTime = String(vo.maxTime);
        if (vo.status === "done" || vo.status === "failed") {
          failedMessage =
            vo.status === "failed" ? vo.message || "运行失败" : "";
          break;
        }
        const next = snapshots[from];
        if (next) next.item.running = true;
      } catch (error) {
        if (++failures >= 3) {
          failedMessage = errorText(error, "查询进度失败");
          break;
        }
      }
    }
    snapshots.forEach(({ item }) => (item.running = false));
    run.active = false;
    if (disposed) return;

    const failedText = counts.failed.length
      ? `，${counts.failed.length} 个失败（用例 ${counts.failed.join("、")}）`
      : "";
    const text = failedMessage
      ? failedMessage
      : mode === "generate"
      ? `生成了 ${counts.done} 个${failedText}`
      : `${counts.same} 个一致${
          counts.diff ? `，${counts.diff} 个不一致` : ""
        }${failedText}`;
    lastRun.value =
      maxTime && !failedMessage ? `${text} · 最长 ${maxTime}ms` : text;
    if (failedMessage || counts.failed.length || counts.diff) {
      message.error(text);
    } else {
      message.success(text);
    }
  };

  /** 输入有问题、跑不了的用例数 */
  const invalidCount = () =>
    items.value.filter((item) => !inputValid(item)).length;

  const runOrExplain = (
    mode: "generate" | "verify",
    targets: JudgeCaseItem[],
    nothing: string
  ) => {
    if (targets.length) return runStandard(mode, targets);
    const invalid = invalidCount();
    message.info(invalid ? `${invalid} 个用例的输入有问题，先改好` : nothing);
    return Promise.resolve();
  };

  const generateEmpty = () =>
    runOrExplain(
      "generate",
      items.value.filter(
        (item) => inputValid(item) && item.expectedCheck.state === "empty"
      ),
      "没有待生成的用例"
    );

  const generateAll = () =>
    runOrExplain("generate", items.value.filter(inputValid), "还没有用例");

  const verifyAll = () =>
    runOrExplain(
      "verify",
      items.value.filter((item) => inputValid(item) && hasExpected(item)),
      "没有带预期输出的用例"
    );

  // ===== 保存 =====

  const isVerified = (item: JudgeCaseItem) =>
    !!item.verify?.ok && item.verify.signature === fullSignature(item);

  /** 保存请求里的用例：没改的只带 id */
  const buildSaveCases = (): QuestionJudgeCaseSaveRequest[] =>
    items.value.map((item) => ({
      id: item.id == null ? undefined : toGeneratedApiId(item.id),
      input:
        item.id == null || item.inputDirty
          ? composeInput(item.values)
          : undefined,
      expectedOutput:
        item.id == null || item.outputDirty
          ? minifyJson(item.expected.trim())
          : undefined,
      inputSource: item.inputSource,
      outputSource: item.outputSource || "manual",
      verified: isVerified(item),
    }));

  const firstProblem = () =>
    items.value.find((item) => isProblem(statusOf(item)));

  const touchStandard = () => {
    standard.version++;
    touched.value = true;
  };

  const dispose = () => {
    disposed = true;
  };

  return reactive({
    items,
    standard,
    run,
    busy,
    lastRun,
    touched,
    summary,
    statusOf,
    isProblem,
    inputValid,
    recheck,
    load,
    setStandard,
    touchStandard,
    ensureLoaded,
    ensureAllLoaded,
    setValue,
    setExpected,
    useStandardOutput,
    addCase,
    copyCase,
    removeCase,
    restoreCase,
    addParameter,
    removeParameter,
    moveParameter,
    recheckAll,
    importPairs,
    downloadAll,
    downloadCase,
    generateEmpty,
    generateAll,
    verifyAll,
    runStandard,
    buildSaveCases,
    firstProblem,
    dispose,
  });
};

export type JudgeCases = ReturnType<typeof useJudgeCases>;

/** 大内容先不放进文本框 */
export const isBigText = (text: string) => text.length > BIG_TEXT_CHARS;
