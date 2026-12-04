/**
 * 按需组装 Monaco：编辑器本体 + 基础命令 + 查找替换 + 代码提示 + 格式化 + 判题支持的语言。
 * 直接 import "monaco-editor" 会把全部语言和功能都打包进来，体积大很多。
 * 界面上用到的编辑器动作（按钮、快捷键调用的 editor.action.*）必须在这里引入对应模块，
 * 少了不会报错，只是动作不存在、按了没反应。
 * JavaScript 的补全和报错由 TypeScript 语言服务提供，跑在单独的 worker 里；
 * 其他语言的补全是关键字加上文档里出现过的词（见 monacoCompletions.ts）。
 * 沙箱判题读写库 require("oj") 的类型（链表、二叉树）交给 TypeScript 语言服务，见 ojTypes.ts。
 * 提示框、悬停说明的样式在 styles/monaco.css。
 */
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/editor/browser/coreCommands";
import "monaco-editor/esm/vs/editor/contrib/find/browser/findController";
// 格式化按钮和 Ctrl+Alt+L 用的 editor.action.formatDocument
import "monaco-editor/esm/vs/editor/contrib/format/browser/formatActions";
import "monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController";
import "monaco-editor/esm/vs/editor/contrib/snippet/browser/snippetController2";
import "monaco-editor/esm/vs/editor/contrib/parameterHints/browser/parameterHints";
import "monaco-editor/esm/vs/editor/contrib/hover/browser/hover";
import "monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution";
import "monaco-editor/esm/vs/basic-languages/go/go.contribution";
import "monaco-editor/esm/vs/basic-languages/java/java.contribution";
import "monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution";
import "monaco-editor/esm/vs/basic-languages/python/python.contribution";
import "monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution";
import "monaco-editor/esm/vs/language/typescript/monaco.contribution";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";

import { registerKeywordCompletions } from "@/components/editor/monacoCompletions";
import { OJ_MODULE_TYPES } from "@/components/editor/ojTypes";
import "@/styles/monaco.css";

self.MonacoEnvironment = {
  getWorker: (_workerId: string, label: string) =>
    label === "typescript" || label === "javascript"
      ? new TsWorker()
      : new EditorWorker(),
};

registerKeywordCompletions(monaco);
monaco.languages.typescript.javascriptDefaults.addExtraLib(
  OJ_MODULE_TYPES,
  "file:///node_modules/oj/index.d.ts"
);

export default monaco;
