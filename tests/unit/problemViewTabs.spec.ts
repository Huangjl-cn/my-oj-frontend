import { parse } from "vue/compiler-sfc";

import source from "@/views/problem/ProblemView.vue?raw";

/**
 * 做题页左边的几栏（题目 / 题解 / 我的提交 / 提交详情 / 笔记）是一串 v-if / v-else-if。
 * 中间插进一个别的带 v-if 的元素，后面几栏就接到它的 v-else 上，登录后点开全是空白（出过一次）。
 */
type Directive = { type: number; name: string; exp?: { content?: string } };
type TemplateNode = {
  type: number;
  children?: TemplateNode[];
  props?: Directive[];
};

/** 模板 AST 里：1 是元素，7 是指令 */
const ELEMENT = 1;
const DIRECTIVE = 7;

const directive = (node: TemplateNode, name: string) =>
  node.props?.find((prop) => prop.type === DIRECTIVE && prop.name === name);

const condition = (node: TemplateNode, name: string) =>
  directive(node, name)?.exp?.content;

/** 找到满足条件的元素，返回它和它的兄弟元素（不算文字和注释） */
const findSiblings = (
  nodes: TemplateNode[],
  test: (node: TemplateNode) => boolean
): { siblings: TemplateNode[]; index: number } | null => {
  const elements = nodes.filter((node) => node.type === ELEMENT);
  const index = elements.findIndex(test);
  if (index >= 0) return { siblings: elements, index };
  for (const node of elements) {
    const found = findSiblings(node.children ?? [], test);
    if (found) return found;
  }
  return null;
};

describe("problem page tabs", () => {
  it("keeps the tabs in one v-if / v-else-if chain", () => {
    const root = parse(source).descriptor.template
      ?.ast as unknown as TemplateNode;
    const found = findSiblings(
      root?.children ?? [],
      (node) => condition(node, "if") === "tab === 'question'"
    );
    expect(found).not.toBeNull();
    const { siblings, index } = found as {
      siblings: TemplateNode[];
      index: number;
    };
    // 题目那一栏后面紧跟着的都是这一串的 v-else-if / v-else
    const chain: string[] = [];
    for (const node of siblings.slice(index + 1)) {
      const branch = condition(node, "else-if");
      if (branch !== undefined) chain.push(branch);
      else if (directive(node, "else")) chain.push("else");
      else break;
    }
    expect(chain.some((item) => item.includes("tab === 'solution'"))).toBe(
      true
    );
    expect(chain.some((item) => item.includes("tab === 'mine'"))).toBe(true);
    expect(chain.some((item) => item.includes("tab === 'notes'"))).toBe(true);
  });
});
