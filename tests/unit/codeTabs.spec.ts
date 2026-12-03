import { getProcessor } from "bytemd";

import codeTabs, {
  codeLanguageLabel,
  normalizeCodeLanguage,
  selectCodeLanguage,
  showCodeTab,
} from "@/components/editor/codeTabs";

const STORAGE_KEY = "myoj:code-tab-language";

/** 走 ByteMD 真实的处理流程（含净化 HTML），再放进页面，像 Viewer 那样挂上插件的事件 */
const render = (markdown: string) => {
  const plugin = codeTabs();
  const body = document.createElement("div");
  body.innerHTML = getProcessor({ plugins: [plugin] })
    .processSync(markdown)
    .toString();
  document.body.appendChild(body);
  const off = plugin.viewerEffect?.({ markdownBody: body, file: {} as never });
  cleanups.push(() => {
    if (typeof off === "function") off();
    body.remove();
  });
  return body;
};

const cleanups: (() => void)[] = [];

const fence = (language: string, code: string) =>
  `\`\`\`${language}\n${code}\n\`\`\``;

const groups = (body: Element) =>
  Array.from(body.querySelectorAll<HTMLElement>(".markdown-code-tabs"));

const tabLabels = (group: Element) =>
  Array.from(group.querySelectorAll(".markdown-code-tab")).map(
    (tab) => tab.textContent
  );

const visibleCode = (group: Element) =>
  Array.from(group.querySelectorAll<HTMLElement>(".markdown-code-tab-panel"))
    .filter((panel) => !panel.hidden)
    .map((panel) => panel.querySelector("code")?.textContent?.trim());

const tab = (group: Element, label: string) =>
  Array.from(group.querySelectorAll<HTMLElement>(".markdown-code-tab")).find(
    (item) => item.textContent === label
  ) as HTMLElement;

const SOLUTION = [
  fence("cpp", "int a;"),
  fence("java", "int b;"),
  fence("python", "c = 0"),
].join("\n\n");

beforeEach(() => localStorage.clear());

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup());
});

describe("code tabs in markdown", () => {
  it("merges adjacent code blocks in different languages into one box", () => {
    const body = render(`## 代码\n\n${SOLUTION}\n\n后面的文字`);

    expect(groups(body)).toHaveLength(1);
    const [group] = groups(body);
    expect(tabLabels(group)).toEqual(["C++", "Java", "Python"]);
    expect(visibleCode(group)).toEqual(["int a;"]);
    expect(body.querySelectorAll("pre")).toHaveLength(3);
    expect(body.lastElementChild?.textContent).toBe("后面的文字");
  });

  it("keeps the code blocks highlightable and the tabs accessible", () => {
    const [group] = groups(render(SOLUTION));
    const tabs = Array.from(group.querySelectorAll(".markdown-code-tab"));
    const panels = Array.from(
      group.querySelectorAll(".markdown-code-tab-panel")
    );

    expect(group.querySelector("pre > code.language-cpp")).not.toBeNull();
    expect(
      group.querySelector(".markdown-code-tabs-bar")?.getAttribute("role")
    ).toBe("tablist");
    expect(tabs.map((item) => item.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    tabs.forEach((item, index) => {
      expect(item.getAttribute("role")).toBe("tab");
      expect(item.getAttribute("aria-controls")).toBe(panels[index].id);
      expect(panels[index].getAttribute("aria-labelledby")).toBe(item.id);
    });
  });

  it("leaves plain text blocks, single blocks and separated blocks alone", () => {
    const body = render(
      [
        fence("text", "输入：head = [1,2,3]"),
        fence("", "输出：[1,3,2]"),
        fence("cpp", "int a;"),
        "中间隔了一段文字",
        fence("java", "int b;"),
      ].join("\n\n")
    );

    expect(groups(body)).toHaveLength(0);
    expect(body.querySelectorAll("pre")).toHaveLength(4);
  });

  it("starts a new box when a language repeats", () => {
    const body = render(
      [
        fence("cpp", "方法一"),
        fence("java", "方法一"),
        fence("cpp", "方法二"),
        fence("py", "方法二"),
      ].join("\n\n")
    );

    expect(groups(body).map(tabLabels)).toEqual([
      ["C++", "Java"],
      ["C++", "Python"],
    ]);
  });

  it("groups code blocks inside lists and quotes too", () => {
    const body = render(
      `> 参考\n>\n> ${fence("go", "x := 1").replace(
        /\n/g,
        "\n> "
      )}\n>\n> ${fence("js", "let x = 1").replace(/\n/g, "\n> ")}`
    );

    expect(groups(body).map(tabLabels)).toEqual([["Go", "JavaScript"]]);
  });

  it("switches every box on the page and remembers the language", () => {
    const first = render(SOLUTION);
    const second = render(
      [fence("java", "int other;"), fence("go", "var other int")].join("\n\n")
    );
    const [box] = groups(first);
    const [otherBox] = groups(second);

    tab(box, "Java").click();

    expect(visibleCode(box)).toEqual(["int b;"]);
    expect(visibleCode(otherBox)).toEqual(["int other;"]);
    expect(tab(box, "Java").getAttribute("aria-selected")).toBe("true");
    expect(tab(box, "Java").tabIndex).toBe(0);
    expect(tab(box, "C++").tabIndex).toBe(-1);
    expect(localStorage.getItem(STORAGE_KEY)).toBe("java");

    // 另一个框没有 Python：切到 Python 时它保持原样
    tab(box, "Python").click();
    expect(visibleCode(otherBox)).toEqual(["int other;"]);

    // 重新渲染时直接显示记住的语言
    const [again] = groups(render(SOLUTION));
    expect(visibleCode(again)).toEqual(["c = 0"]);
  });

  it("moves between tabs with the arrow keys, Home and End", () => {
    const [box] = groups(render(SOLUTION));
    const press = (key: string) =>
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true })
      );
    tab(box, "C++").focus();

    press("ArrowRight");
    expect(visibleCode(box)).toEqual(["int b;"]);
    expect(document.activeElement).toBe(tab(box, "Java"));

    press("End");
    expect(visibleCode(box)).toEqual(["c = 0"]);

    press("ArrowRight");
    expect(visibleCode(box)).toEqual(["int a;"]);

    press("ArrowLeft");
    expect(visibleCode(box)).toEqual(["c = 0"]);

    press("Home");
    expect(visibleCode(box)).toEqual(["int a;"]);
  });

  it("stops listening after the viewer is cleaned up", () => {
    const body = render(SOLUTION);
    const [box] = groups(body);
    cleanups.splice(0).forEach((cleanup) => cleanup());
    document.body.appendChild(body);

    tab(box, "Java").click();

    expect(visibleCode(box)).toEqual(["int a;"]);
    body.remove();
  });

  it("names the common languages and their aliases", () => {
    expect(
      ["c++", "py", "Python3", "golang", "js", "ts", "ruby"].map((lang) =>
        codeLanguageLabel(normalizeCodeLanguage(lang))
      )
    ).toEqual([
      "C++",
      "Python",
      "Python",
      "Go",
      "JavaScript",
      "TypeScript",
      "ruby",
    ]);
  });

  it("does nothing for a language the box does not have", () => {
    const [box] = groups(render(SOLUTION));

    expect(showCodeTab(box, "rust")).toBe(false);
    selectCodeLanguage("rust");
    expect(visibleCode(box)).toEqual(["int a;"]);
  });
});
