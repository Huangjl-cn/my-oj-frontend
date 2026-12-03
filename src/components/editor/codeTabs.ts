import type { BytemdPlugin } from "bytemd";

/**
 * Markdown 里紧挨着的、标了不同语言的代码块，合成一个带标签页的代码框（写法和力扣题解一样）：
 *
 *     ```cpp
 *     ...
 *     ```
 *     ```java
 *     ...
 *     ```
 *
 * - 不标语言的、标 text 这类纯文本的代码块不合并，示例的输入输出照常一块块显示；
 * - 同一种语言再出现时，从它开始另起一组；中间隔了文字的不算紧挨着；
 * - 标签页在生成 HTML 时就做好（rehype，在 ByteMD 净化 HTML 之后执行），点击和键盘切换在正文上代理；
 * - 选中的语言记在浏览器里，页面上所有代码框一起切换，下次打开默认显示它。
 */

/** 不合并的纯文本代码块 */
const PLAIN_LANGUAGES = new Set([
  "text",
  "txt",
  "plain",
  "plaintext",
  "output",
  "console",
  "nohighlight",
]);

/** 同一种语言的不同写法，合并、切换时当作一种 */
const LANGUAGE_ALIASES: Record<string, string> = {
  "c++": "cpp",
  cc: "cpp",
  cxx: "cpp",
  py: "python",
  python3: "python",
  golang: "go",
  js: "javascript",
  ts: "typescript",
  kt: "kotlin",
  rs: "rust",
  cs: "csharp",
  "c#": "csharp",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
};

const LANGUAGE_LABELS: Record<string, string> = {
  cpp: "C++",
  c: "C",
  java: "Java",
  python: "Python",
  go: "Go",
  javascript: "JavaScript",
  typescript: "TypeScript",
  kotlin: "Kotlin",
  rust: "Rust",
  csharp: "C#",
  shell: "Shell",
  sql: "SQL",
};

const STORAGE_KEY = "myoj:code-tab-language";

export const normalizeCodeLanguage = (language: string): string => {
  const lang = language.trim().toLowerCase();
  return LANGUAGE_ALIASES[lang] ?? lang;
};

export const codeLanguageLabel = (language: string): string =>
  LANGUAGE_LABELS[language] ?? language;

/** 上次选中的语言；读不到（隐私模式、存储被禁）时显示每组的第一个 */
export const loadCodeLanguage = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const saveCodeLanguage = (language: string) => {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // 存不下就只在这次打开页面时有效
  }
};

// region 生成 HTML：hast 上把相邻的代码块换成标签页

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

interface CodeBlock {
  node: HastNode;
  language: string;
}

const element = (
  tagName: string,
  properties: Record<string, unknown>,
  children: HastNode[]
): HastNode => ({ type: "element", tagName, properties, children });

const classNames = (node: HastNode): string[] => {
  const value = node.properties?.className;
  if (Array.isArray(value)) return value.map(String);
  return typeof value === "string" ? value.split(/\s+/) : [];
};

/** pre > code.language-xxx 的语言；不是代码块、没标语言或是纯文本时返回 null */
const codeBlockLanguage = (node: HastNode): string | null => {
  if (node.type !== "element" || node.tagName !== "pre") return null;
  const code = node.children?.find((child) => child.type === "element");
  if (!code || code.tagName !== "code") return null;
  const name = classNames(code).find((cls) => cls.startsWith("language-"));
  if (!name) return null;
  const language = normalizeCodeLanguage(name.slice("language-".length));
  return language && !PLAIN_LANGUAGES.has(language) ? language : null;
};

const isBlankText = (node: HastNode) =>
  node.type === "text" && !(node.value ?? "").trim();

let groupCount = 0;

const buildTabs = (blocks: CodeBlock[], preferred: string | null): HastNode => {
  const id = `md-code-tabs-${++groupCount}`;
  const active = Math.max(
    0,
    blocks.findIndex((block) => block.language === preferred)
  );
  const tabs = blocks.map((block, index) =>
    element(
      "button",
      {
        type: "button",
        role: "tab",
        className: ["markdown-code-tab"],
        id: `${id}-tab-${index}`,
        ariaControls: `${id}-panel-${index}`,
        ariaSelected: index === active ? "true" : "false",
        tabIndex: index === active ? 0 : -1,
        dataLanguage: block.language,
      },
      [{ type: "text", value: codeLanguageLabel(block.language) }]
    )
  );
  const panels = blocks.map((block, index) =>
    element(
      "div",
      {
        role: "tabpanel",
        className: ["markdown-code-tab-panel"],
        id: `${id}-panel-${index}`,
        ariaLabelledBy: `${id}-tab-${index}`,
        dataLanguage: block.language,
        hidden: index !== active,
      },
      [block.node]
    )
  );
  return element("div", { className: ["markdown-code-tabs"] }, [
    element(
      "div",
      { role: "tablist", className: ["markdown-code-tabs-bar"] },
      tabs
    ),
    ...panels,
  ]);
};

const groupChildren = (parent: HastNode, preferred: string | null) => {
  const children = parent.children ?? [];
  const result: HastNode[] = [];
  let index = 0;
  while (index < children.length) {
    const child = children[index];
    const language = codeBlockLanguage(child);
    if (!language) {
      if (child.children && child.tagName !== "pre") {
        groupChildren(child, preferred);
      }
      result.push(child);
      index += 1;
      continue;
    }

    const blocks: CodeBlock[] = [{ node: child, language }];
    let next = index + 1;
    let end = next;
    while (next < children.length) {
      if (isBlankText(children[next])) {
        next += 1;
        continue;
      }
      const nextLanguage = codeBlockLanguage(children[next]);
      if (
        !nextLanguage ||
        blocks.some((block) => block.language === nextLanguage)
      ) {
        break;
      }
      blocks.push({ node: children[next], language: nextLanguage });
      next += 1;
      end = next;
    }

    if (blocks.length < 2) {
      result.push(child);
      index += 1;
    } else {
      result.push(buildTabs(blocks, preferred));
      index = end;
    }
  }
  parent.children = result;
};

/** 把 hast 里相邻的代码块换成标签页（导出给测试用） */
export const groupCodeBlocks = (
  tree: unknown,
  preferred: string | null = loadCodeLanguage()
) => {
  groupChildren(tree as HastNode, preferred);
};

// endregion

// region 切换

const tabsOf = (group: Element): HTMLElement[] => {
  const bar = Array.from(group.children).find((child) =>
    child.classList.contains("markdown-code-tabs-bar")
  );
  return Array.from(bar?.children ?? []) as HTMLElement[];
};

/** 在一组代码框里显示某种语言；这组没有这种语言时不动，返回 false */
export const showCodeTab = (group: Element, language: string): boolean => {
  const tabs = tabsOf(group);
  if (!tabs.some((tab) => tab.dataset.language === language)) return false;
  tabs.forEach((tab) => {
    const selected = tab.dataset.language === language;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  Array.from(group.children).forEach((child) => {
    if (child.classList.contains("markdown-code-tab-panel")) {
      (child as HTMLElement).hidden =
        (child as HTMLElement).dataset.language !== language;
    }
  });
  return true;
};

/** 选中一种语言：记下来，页面上所有有这种语言的代码框一起切过去 */
export const selectCodeLanguage = (
  language: string,
  scope: ParentNode = document
) => {
  saveCodeLanguage(language);
  scope
    .querySelectorAll(".markdown-code-tabs")
    .forEach((group) => showCodeTab(group, language));
};

const tabFromEvent = (event: Event): HTMLElement | null => {
  const target = event.target as Element | null;
  return (
    (target?.closest?.(".markdown-code-tab") as HTMLElement | null) ?? null
  );
};

const handleClick = (event: Event) => {
  const tab = tabFromEvent(event);
  const language = tab?.dataset.language;
  if (language) selectCodeLanguage(language, tab.ownerDocument);
};

/** 标签上按左右方向键、Home、End 切换（WAI-ARIA 标签页的键盘约定） */
const handleKeydown = (event: KeyboardEvent) => {
  const tab = tabFromEvent(event);
  const group = tab?.closest(".markdown-code-tabs");
  if (!tab || !group) return;
  const tabs = tabsOf(group);
  const current = tabs.indexOf(tab);
  const target = {
    ArrowRight: tabs[(current + 1) % tabs.length],
    ArrowLeft: tabs[(current - 1 + tabs.length) % tabs.length],
    Home: tabs[0],
    End: tabs[tabs.length - 1],
  }[event.key];
  if (!target?.dataset.language) return;
  event.preventDefault();
  selectCodeLanguage(target.dataset.language, tab.ownerDocument);
  target.focus();
};

// endregion

export default function codeTabs(): BytemdPlugin {
  return {
    rehype: (processor) =>
      processor.use(() => (tree: unknown) => groupCodeBlocks(tree)),
    viewerEffect({ markdownBody }) {
      markdownBody.addEventListener("click", handleClick);
      markdownBody.addEventListener("keydown", handleKeydown);
      return () => {
        markdownBody.removeEventListener("click", handleClick);
        markdownBody.removeEventListener("keydown", handleKeydown);
      };
    },
  };
}
