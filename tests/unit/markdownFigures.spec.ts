import { getProcessor } from "bytemd";

import codeTabs from "@/components/editor/codeTabs";
import {
  componentsOf,
  EDGE_LENGTH,
  layoutGraph,
  NODE_SPACING,
} from "@/components/editor/graphLayout";
import {
  layoutTree,
  nodeWidth,
  parseGraph,
  parseGrid,
  parseList,
  parseTree,
} from "@/components/editor/markdownDiagrams";
import markdownFigures from "@/components/editor/markdownFigures";
import {
  galleryBox,
  galleryMaxHeight,
  setupGalleries,
  showGalleryItem,
} from "@/components/editor/markdownGallery";
import markdownImages, {
  parseImageAlt,
  resizeImageSource,
} from "@/components/editor/markdownImages";
import {
  closeLightbox,
  fitSize,
  isLightboxOpen,
  openLightbox,
} from "@/components/editor/markdownLightbox";
import { writeImageWidth } from "@/components/editor/markdownResize";

const cleanups: (() => void)[] = [];

afterEach(() => {
  closeLightbox();
  cleanups.splice(0).forEach((cleanup) => cleanup());
});

/** 和 MdViewer 一样的顺序走 ByteMD 真实的处理流程（含净化 HTML），再放进页面 */
const render = (markdown: string, withEffects = false) => {
  const plugins = [markdownFigures(), codeTabs(), markdownImages()];
  const body = document.createElement("div");
  body.className = "markdown-body";
  body.innerHTML = getProcessor({ plugins }).processSync(markdown).toString();
  document.body.appendChild(body);
  const offs = withEffects
    ? plugins.map((plugin) =>
        plugin.viewerEffect?.({ markdownBody: body, file: {} as never })
      )
    : [];
  cleanups.push(() => {
    offs.forEach((off) => typeof off === "function" && off());
    body.remove();
  });
  return body;
};

const fence = (language: string, code: string) =>
  `\`\`\`${language}\n${code}\n\`\`\``;

describe("图片大小（Obsidian 的写法）", () => {
  it("说明后面的 |宽、|宽x高", () => {
    expect(parseImageAlt("树|300")).toEqual({
      alt: "树",
      width: 300,
      height: null,
    });
    expect(parseImageAlt("树 | 300x200")).toEqual({
      alt: "树",
      width: 300,
      height: 200,
    });
    expect(parseImageAlt("|240")).toEqual({
      alt: "",
      width: 240,
      height: null,
    });
    expect(parseImageAlt("a|b")).toEqual({
      alt: "a|b",
      width: null,
      height: null,
    });
    // 太小、太大的不认，当说明
    expect(parseImageAlt("x|5").width).toBeNull();
    expect(parseImageAlt("x|99999").width).toBeNull();
  });

  it("改源码里的一张图：只动说明里的宽度，地址和标题不动", () => {
    const source = '前面\n![树|300](/img/a.png "标题")\n后面';
    const start = source.indexOf("!");
    const end = source.indexOf("\n后面");
    expect(resizeImageSource(source, start, end, 180.4)).toBe(
      '![树|180](/img/a.png "标题")'
    );
    expect(resizeImageSource(source, start, end, null)).toBe(
      '![树](/img/a.png "标题")'
    );
    // 位置已经对不上（预览还没跟上编辑）就不改
    expect(resizeImageSource(source, 0, 5, 100)).toBeNull();
  });

  it("渲染：宽度写到 img 上，说明里不显示 |300，记下在源码里的位置", () => {
    const body = render("看图：\n\n![树|300](/img/a.png)");
    const img = body.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("alt")).toBe("树");
    expect(img.getAttribute("width")).toBe("300");
    // 笔记卡片里按高度缩小时用它限制宽度
    expect(img.getAttribute("style")).toBe("--md-img-width: 300px");
    expect(img.dataset.srcStart).toBe(String("看图：\n\n".length));
    expect(img.dataset.srcEnd).toBe(
      String("看图：\n\n![树|300](/img/a.png)".length)
    );
    expect(img.getAttribute("loading")).toBe("lazy");
    // 写了说明：单独一张图也把说明显示在图下面
    expect(
      img.closest("figure.md-figure")?.querySelector("figcaption")?.textContent
    ).toBe("树");
  });

  it("单张图片的说明写了才显示：没写、以前自动填的「图片」、夹在文字里的都不显示", () => {
    expect(render("![](/img/a.png)").querySelector("figure")).toBeNull();
    expect(render("![|300](/img/a.png)").querySelector("figure")).toBeNull();
    expect(render("![图片](/img/a.png)").querySelector("figure")).toBeNull();
    expect(
      render("看 ![树](/img/a.png) 这里").querySelector("figure")
    ).toBeNull();
  });

  it("宽高都写了：按写的比例占位，不变形", () => {
    const img = render("![a|300x150](/img/a.png)").querySelector(
      "img"
    ) as HTMLImageElement;
    expect(img.getAttribute("height")).toBe("150");
    expect(img.getAttribute("style")).toBe(
      "--md-img-width: 300px; aspect-ratio: 300 / 150; object-fit: contain"
    );
  });
});

describe("画图：读写法", () => {
  it("tree：力扣的层序数组，也认 root = 和 Python 的 None", () => {
    expect(parseTree("[3,9,20,null,null,15,7]")).toEqual({
      spec: { kind: "tree", values: ["3", "9", "20", null, null, "15", "7"] },
    });
    expect(parseTree("root = [1,None,2]")).toEqual({
      spec: { kind: "tree", values: ["1", null, "2"] },
    });
    expect(parseTree("[]")).toEqual({ error: "树是空的" });
    expect(parseTree("1,2,3")).toHaveProperty("error");
    expect(parseTree("[[1],[2]]")).toHaveProperty("error");
  });

  it("list：pos 可以另起一行，也可以和数组写在一行", () => {
    expect(parseList("[3,2,0,-4]\npos = 1")).toEqual({
      spec: { kind: "list", values: ["3", "2", "0", "-4"], cycleAt: 1 },
    });
    expect(parseList("head = [3,2,0,-4], pos = 1")).toEqual({
      spec: { kind: "list", values: ["3", "2", "0", "-4"], cycleAt: 1 },
    });
    expect(parseList("[1,2]\npos = -1")).toEqual({
      spec: { kind: "list", values: ["1", "2"], cycleAt: null },
    });
    expect(parseList("[1,2]\npos = 2")).toEqual({ error: "pos 最大是 1" });
    expect(parseList("[1,2]\npos = x")).toEqual({ error: "pos 要写一个整数" });
    expect(parseList("[1,null]")).toHaveProperty("error");
  });

  it("grid：二维数组或一行一行写，mark 是高亮的格子", () => {
    const json = parseGrid(
      '[["1","1","0"],["0","1","0"]]\nmark = [[0,0],[1,1]]'
    );
    expect(json).toEqual({
      spec: {
        kind: "grid",
        rows: [
          ["1", "1", "0"],
          ["0", "1", "0"],
        ],
        marks: new Set(["0,0", "1,1"]),
      },
    });
    const plain = parseGrid("1 1 0\n0 1 0");
    expect(
      "spec" in plain && plain.spec.kind === "grid" && plain.spec.rows
    ).toEqual([
      ["1", "1", "0"],
      ["0", "1", "0"],
    ]);
    expect(parseGrid("[[1]]\nmark = [1,2]")).toEqual({
      error: "mark 要写成 [[行,列], ...]",
    });
  });

  it("太长的值显示时截短", () => {
    const parsed = parseTree('["abcdefghijklmnop"]');
    expect(
      "spec" in parsed && parsed.spec.kind === "tree" && parsed.spec.values[0]
    ).toBe("abcdefghijk…");
  });
});

describe("画图：图（点和边）", () => {
  const spec = (text: string) => {
    const parsed = parseGraph(text);
    if ("error" in parsed) throw new Error(parsed.error);
    if (parsed.spec.kind !== "graph") throw new Error(parsed.spec.kind);
    return parsed.spec;
  };

  it("力扣的边列表：点按编号排，第三个数是权值，另起一行 directed 是有向图", () => {
    expect(spec("[[1,2],[2,3],[3,1],[3,4]]")).toEqual({
      kind: "graph",
      nodes: ["1", "2", "3", "4"],
      edges: [
        { from: 0, to: 1, weight: null },
        { from: 1, to: 2, weight: null },
        { from: 2, to: 0, weight: null },
        { from: 2, to: 3, weight: null },
      ],
      directed: false,
    });
    const weighted = spec("edges = [[0,1,4],[1,2,-1]]\ndirected");
    expect(weighted.directed).toBe(true);
    expect(weighted.edges.map((e) => e.weight)).toEqual(["4", "-1"]);
    expect(spec("[[1,2]]\n有向").directed).toBe(true);
    // 字母也行（Python 写法），按出现的先后
    expect(spec("[['b','a'],['a','c']]").nodes).toEqual(["b", "a", "c"]);
    // 点上的字里有 directed 不算
    expect(spec('[["directed","x"]]').directed).toBe(false);
  });

  it("n：没连边的孤立点也画出来；有 0 就从 0 编号，出现 n 就从 1 编号", () => {
    expect(spec("n = 5, edges = [[0,1],[1,2]]").nodes).toEqual([
      "0",
      "1",
      "2",
      "3",
      "4",
    ]);
    expect(spec("[[2,1,1],[2,3,1],[3,4,1]]\nn = 4").nodes).toEqual([
      "1",
      "2",
      "3",
      "4",
    ]);
    const isolated = spec("n = 3");
    expect(isolated.nodes).toEqual(["0", "1", "2"]);
    expect(isolated.edges).toEqual([]);
    expect(spec("n = 3\n[[0,2]]").edges).toEqual([
      { from: 0, to: 2, weight: null },
    ]);
  });

  it("写错了说原因", () => {
    expect(parseGraph("[]")).toEqual({ error: "图是空的" });
    expect(parseGraph("[[1]]")).toEqual({
      error: "要一个边列表，比如 [[1,2],[2,3]]",
    });
    expect(parseGraph("[[1,null]]")).toEqual({
      error: "要一个边列表，比如 [[1,2],[2,3]]",
    });
    expect(parseGraph("n = 3\n[[0,5]]")).toEqual({
      error: "点的编号要在 0 到 2 之间",
    });
    expect(parseGraph("n = 2\n[['a','b']]")).toEqual({
      error: "写了 n，点就要用整数编号",
    });
    expect(parseGraph("n = 51")).toEqual({ error: "点太多了，最多 50 个" });
    const many = JSON.stringify(
      Array.from({ length: 201 }, (_, i) => [i % 10, (i + 1) % 10])
    );
    expect(parseGraph(many)).toEqual({ error: "边太多了，最多 200 条" });
  });

  it("排位置：同一张图每次一样，任意两个点不重叠", () => {
    // 固定的伪随机边，不用 Math.random
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
    const edge = (a: number, b: number): [number, number] => [a, b];
    const graphs: [number[], [number, number][]][] = [
      // 环、星形、50 个点 120 条乱连的边（有重复、有自己连自己）、全是孤立点
      [
        Array(12).fill(32),
        Array.from({ length: 12 }, (_, i) => edge(i, (i + 1) % 12)),
      ],
      [
        Array(21).fill(32),
        Array.from({ length: 20 }, (_, i) => edge(0, i + 1)),
      ],
      [
        Array.from({ length: 50 }, (_, i) => nodeWidth(String(i * 1000))),
        Array.from({ length: 120 }, () => edge(next() % 50, next() % 50)),
      ],
      [Array(6).fill(32), []],
    ];
    for (const [widths, edges] of graphs) {
      const first = layoutGraph(widths, edges);
      expect(layoutGraph(widths, edges)).toEqual(first);
      // 点画成圆或两头圆的长条（半径 16）：两个长条中间那段线的距离减去 32 就是边框之间的空隙
      for (let i = 0; i < first.length; i += 1) {
        for (let j = i + 1; j < first.length; j += 1) {
          const dx = Math.max(
            0,
            Math.abs(first[i].x - first[j].x) -
              (widths[i] / 2 - 16) -
              (widths[j] / 2 - 16)
          );
          const dy = Math.abs(first[i].y - first[j].y);
          expect(Math.hypot(dx, dy) - 32).toBeGreaterThanOrEqual(
            NODE_SPACING - 0.01
          );
        }
      }
    }
  });
});

describe("画图：图的排位置", () => {
  const size = (points: { x: number; y: number }[]) => ({
    width:
      Math.max(...points.map((p) => p.x)) - Math.min(...points.map((p) => p.x)),
    height:
      Math.max(...points.map((p) => p.y)) - Math.min(...points.map((p) => p.y)),
  });

  it("边长的中位数是 EDGE_LENGTH；一条链横着放，编号小的在左边", () => {
    const chain = layoutGraph(Array(4).fill(32), [
      [1, 0],
      [1, 2],
      [2, 3],
    ]);
    const lengths = [
      [0, 1],
      [1, 2],
      [2, 3],
    ].map(([a, b]) =>
      Math.hypot(chain[a].x - chain[b].x, chain[a].y - chain[b].y)
    );
    expect(lengths.sort((a, b) => a - b)[1]).toBeCloseTo(EDGE_LENGTH, 0);
    expect(size(chain).width).toBeGreaterThan(size(chain).height * 3);
    expect(chain[0].x).toBeLessThan(chain[3].x);
  });

  it("不连通的几块各排各的，从左到右排成一行，孤立点不会飘远", () => {
    expect(
      componentsOf(6, [
        [0, 1],
        [1, 2],
        [3, 4],
        [5, 5],
      ])
    ).toEqual([[0, 1, 2], [3, 4], [5]]);
    const points = layoutGraph(Array(6).fill(32), [
      [0, 1],
      [1, 2],
      [3, 4],
    ]);
    expect(size(points).width).toBeLessThan(480);
    expect(size(points).height).toBeLessThan(120);
    // 从左到右：0-1-2 那块、3-4、孤立的 5
    const right = (nodes: number[]) =>
      Math.max(...nodes.map((i) => points[i].x));
    const left = (nodes: number[]) =>
      Math.min(...nodes.map((i) => points[i].x));
    expect(right([0, 1, 2])).toBeLessThan(left([3, 4]));
    expect(right([3, 4])).toBeLessThan(points[5].x);
    // 孤立点多了就换行
    expect(size(layoutGraph(Array(20).fill(32), [])).height).toBeGreaterThan(0);
  });
});

describe("画图：二叉树排位置", () => {
  it("父节点在两个孩子正中，同一层的节点不重叠", () => {
    const { nodes } = layoutTree(["1", "2", "3", "4", "5", "6", "7", "8"]);
    const byLabel = Object.fromEntries(nodes.map((node) => [node.label, node]));
    expect(byLabel["1"].x).toBeCloseTo((byLabel["2"].x + byLabel["3"].x) / 2);
    expect(byLabel["2"].y).toBe(byLabel["3"].y);
    const levels = new Map<number, typeof nodes>();
    nodes.forEach((node) =>
      levels.set(node.y, [...(levels.get(node.y) ?? []), node])
    );
    levels.forEach((level) => {
      const sorted = [...level].sort((a, b) => a.x - b.x);
      for (let i = 1; i < sorted.length; i += 1) {
        const gap =
          sorted[i].x -
          sorted[i].width / 2 -
          (sorted[i - 1].x + sorted[i - 1].width / 2);
        expect(gap).toBeGreaterThanOrEqual(10);
      }
    });
    // 所有节点都在画布里
    const { width } = layoutTree(["1", "2", "3", "4", "5", "6", "7", "8"]);
    nodes.forEach((node) => {
      expect(node.x - node.width / 2).toBeGreaterThanOrEqual(0);
      expect(node.x + node.width / 2).toBeLessThanOrEqual(width);
    });
  });

  it("只有一个孩子：偏向那一边；中间的空位跳过", () => {
    const { nodes } = layoutTree(["1", null, "2", "3"]);
    // 节点按先根的顺序给：1，1 的右孩子 2，2 的左孩子 3
    const [root, right, leftOfRight] = nodes;
    expect(nodes.map((node) => node.label)).toEqual(["1", "2", "3"]);
    expect(right.x).toBeGreaterThan(root.x);
    expect(leftOfRight.x).toBeLessThan(right.x);
    expect(leftOfRight.parent).toBe(1);
  });
});

describe("画图：渲染", () => {
  it("```tree 画成 SVG：一个节点一个圆、一条边一根线，说明写在代码块语言后面", () => {
    const body = render(fence("tree 示例 1", "[3,9,20,null,null,15,7]"));
    const figure = body.querySelector("figure.md-diagram") as HTMLElement;
    expect(figure.dataset.kind).toBe("tree");
    expect(figure.querySelectorAll("circle")).toHaveLength(5);
    expect(figure.querySelectorAll("line.md-dg-edge")).toHaveLength(4);
    expect(figure.querySelector("figcaption")?.textContent).toBe("示例 1");
    expect(body.querySelector("pre")).toBeNull();
  });

  it("链表画箭头，成环时多一条绕回去的线；网格高亮标出来的格子", () => {
    const list = render(fence("list", "[3,2,0,-4]\npos = 1"));
    expect(list.querySelectorAll("rect.md-dg-node")).toHaveLength(4);
    expect(list.querySelectorAll("path.md-dg-arrow")).toHaveLength(4);
    const grid = render(fence("grid", "1 0\n0 1\nmark = [[0,0]]"));
    expect(grid.querySelectorAll("rect.md-dg-cell")).toHaveLength(4);
    expect(grid.querySelectorAll("rect.is-marked")).toHaveLength(1);
  });

  it("```graph：一个点一个圆，一条边一根线；有向图每条边一个箭头，权值垫着底色", () => {
    const body = render(
      fence("graph 示例 1", "[[1,2,7],[2,3,1],[3,1,2],[3,4,5]]")
    );
    const figure = body.querySelector("figure.md-diagram") as HTMLElement;
    expect(figure.dataset.kind).toBe("graph");
    expect(figure.querySelectorAll("circle.md-dg-node")).toHaveLength(4);
    expect(figure.querySelectorAll("path.md-dg-edge")).toHaveLength(4);
    expect(figure.querySelectorAll("path.md-dg-arrow")).toHaveLength(0);
    expect(
      Array.from(figure.querySelectorAll("text.md-dg-weight")).map(
        (t) => t.textContent
      )
    ).toEqual(["7", "1", "2", "5"]);
    expect(figure.querySelectorAll("rect.md-dg-weight-bg")).toHaveLength(4);
    expect(figure.querySelector("svg")?.getAttribute("aria-label")).toBe("图");
    expect(figure.querySelector("figcaption")?.textContent).toBe("示例 1");

    // 两个方向的边各弯向一边（曲线），自己连自己是一个小圈
    const directed = render(
      fence("graph", "[[1,2],[2,1],[2,2],[2,3]]\ndirected")
    );
    const edges = Array.from(
      directed.querySelectorAll<SVGPathElement>("path.md-dg-edge")
    ).map((p) => p.getAttribute("d") ?? "");
    expect(edges).toHaveLength(4);
    expect(edges.filter((d) => d.includes("Q"))).toHaveLength(2);
    expect(edges.filter((d) => d.includes("C"))).toHaveLength(1);
    expect(directed.querySelectorAll("path.md-dg-arrow")).toHaveLength(4);
    expect(directed.querySelector("svg")?.getAttribute("aria-label")).toBe(
      "有向图"
    );
  });

  it("画不出来：照旧显示代码，下面说原因", () => {
    const body = render(fence("tree", "[]"));
    expect(body.querySelector("pre code")?.textContent).toContain("[]");
    expect(body.querySelector(".md-diagram-error")?.textContent).toBe(
      "画不出来：树是空的"
    );
  });

  it("相邻的两个画图代码块合成图组，不被当成代码标签页", () => {
    const body = render(`${fence("tree", "[1,2]")}\n${fence("list", "[1,2]")}`);
    expect(body.querySelector(".markdown-code-tabs")).toBeNull();
    expect(
      body.querySelectorAll(".md-gallery .md-gallery-item svg")
    ).toHaveLength(2);
  });
});

describe("图组：紧挨着（不空行）的图合成一个框", () => {
  it("嵌套列表照常渲染（列表项开头的文字只有 start、没有 end），后面的图组照样合", () => {
    const body = render(
      "1. 外层\n   - 里层 `a`\n2. 第二项\n\n![a](/img/a.png)\n![b](/img/b.png)"
    );
    expect(body.querySelectorAll("li")).toHaveLength(3);
    expect(body.querySelectorAll(".md-gallery .md-gallery-item")).toHaveLength(
      2
    );
  });

  it("相邻几行的图片合成一组，第一张显示，说明和计数在下面", () => {
    const body = render(
      "![第一张](/img/a.png)\n![第二张|300](/img/b.png)\n![](/img/c.png)"
    );
    const gallery = body.querySelector(".md-gallery") as HTMLElement;
    expect(gallery.getAttribute("aria-label")).toBe("图组，共 3 张");
    const items = gallery.querySelectorAll(".md-gallery-item");
    expect(items).toHaveLength(3);
    expect(items[0].classList.contains("is-active")).toBe(true);
    expect(items[1].getAttribute("aria-hidden")).toBe("true");
    expect(gallery.querySelector(".md-gallery-caption")?.textContent).toBe(
      "第一张"
    );
    expect(gallery.querySelector(".md-gallery-count")?.textContent).toBe(
      "1 / 3"
    );
    // 切换在框下面，不压在图上：最右边是「1 / 3 ‹ ›」
    expect(
      Array.from(
        gallery.querySelector(".md-gallery-pager")?.children ?? []
      ).map((child) => child.className)
    ).toEqual([
      "md-gallery-count",
      "md-gallery-nav is-prev",
      "md-gallery-nav is-next",
    ]);
    expect(
      gallery.querySelector(".md-gallery-stage .md-gallery-nav")
    ).toBeNull();
    expect(
      gallery.querySelectorAll(
        ".md-gallery-foot .md-gallery-pager .md-gallery-nav"
      )
    ).toHaveLength(2);
    // 框里没显示的图也要早点加载，才能定框的大小
    expect(items[1].querySelector("img")?.getAttribute("loading")).toBe(
      "eager"
    );
    expect(
      (gallery.querySelector(".md-gallery-nav.is-prev") as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("组里没写说明的、以前自动填的「图片」，说明那里空着", () => {
    const body = render(
      "![图片](/img/a.png)\n![](/img/b.png)\n![树](/img/c.png)"
    );
    expect(
      Array.from(body.querySelectorAll<HTMLElement>(".md-gallery-item")).map(
        (item) => item.dataset.caption
      )
    ).toEqual(["", "", "树"]);
    expect(body.querySelector(".md-gallery-caption")?.textContent).toBe("");
  });

  it("空了行的照样单独显示；夹着文字的段落不算", () => {
    expect(
      render("![a](/img/a.png)\n\n![b](/img/b.png)").querySelector(
        ".md-gallery"
      )
    ).toBeNull();
    expect(
      render("看 ![a](/img/a.png)\n![b](/img/b.png)").querySelector(
        ".md-gallery"
      )
    ).toBeNull();
  });

  it("图片和画的图可以混在一组，说明各自带着", () => {
    const body = render(
      `![截图](/img/a.png)\n${fence("tree 示例", "[1,2,3]")}`
    );
    const items = Array.from(
      body.querySelectorAll<HTMLElement>(".md-gallery-item")
    );
    expect(items.map((item) => item.dataset.caption)).toEqual(["截图", "示例"]);
    expect(items[1].querySelector("svg.md-dg-svg")).not.toBeNull();
  });

  it("框的大小：按最宽、最高的那张定，矮的居中缩放，不超过限高", () => {
    const box = galleryBox(
      600,
      [{ width: 400, ratio: 2 }, { width: 300, ratio: 0.5 }, null],
      500
    );
    expect(box.width).toBe(400);
    // 第二张 300 宽、600 高，被 500 的限高压住
    expect(box.height).toBe(500);
    expect(box.items[0]).toEqual({ width: 400, height: 200 });
    expect(box.items[1]).toEqual({ width: 250, height: 500 });
    // 都很小：框至少 200 宽，下面放得下说明和切换；图在框里居中，不放大
    expect(galleryBox(600, [{ width: 120, ratio: 1 }], 500)).toEqual({
      width: 200,
      height: 120,
      items: [{ width: 120, height: 120 }],
    });
    // 都比正文宽：宽取正文宽
    expect(galleryBox(320, [{ width: 1200, ratio: 4 }], 500).width).toBe(320);
  });

  it("左右切换：按钮、键盘；两头的按钮变灰，框的大小不变", () => {
    const body = render(
      `${fence("tree", "[1,2,3]")}\n${fence("list", "[1,2,3]")}\n${fence(
        "grid",
        "1 0"
      )}`,
      true
    );
    const gallery = body.querySelector(".md-gallery") as HTMLElement;
    const stage = gallery.querySelector(".md-gallery-stage") as HTMLElement;
    const prev = gallery.querySelector(
      ".md-gallery-nav.is-prev"
    ) as HTMLButtonElement;
    const next = gallery.querySelector(
      ".md-gallery-nav.is-next"
    ) as HTMLButtonElement;
    const sizeBefore = stage.style.height;

    next.click();
    expect(gallery.querySelector(".md-gallery-count")?.textContent).toBe(
      "2 / 3"
    );
    expect(prev.disabled).toBe(false);
    gallery.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })
    );
    expect(gallery.querySelector(".md-gallery-count")?.textContent).toBe(
      "3 / 3"
    );
    expect(next.disabled).toBe(true);
    next.click();
    expect(gallery.querySelector(".md-gallery-count")?.textContent).toBe(
      "3 / 3"
    );
    showGalleryItem(gallery, 0);
    expect(gallery.querySelector(".md-gallery-count")?.textContent).toBe(
      "1 / 3"
    );
    expect(stage.style.height).toBe(sizeBefore);
    // 点切换按钮不会打开大图
    expect(isLightboxOpen()).toBe(false);
  });

  it("setupGalleries 返回的清理函数解开事件", () => {
    const body = render(`${fence("tree", "[1]")}\n${fence("tree", "[2]")}`);
    const stop = setupGalleries(body);
    stop();
    const next = body.querySelector(
      ".md-gallery-nav.is-next"
    ) as HTMLButtonElement;
    next.click();
    expect(body.querySelector(".md-gallery-count")?.textContent).toBe("1 / 2");
  });
});

describe("点开看大图", () => {
  it("等比缩放到窗口里，最多放大几倍", () => {
    expect(fitSize(400, 200, 800, 800, 3)).toEqual({ width: 800, height: 400 });
    expect(fitSize(100, 100, 800, 800, 2)).toEqual({ width: 200, height: 200 });
    expect(fitSize(2000, 1000, 1000, 1000, 2)).toEqual({
      width: 1000,
      height: 500,
    });
  });

  it("点画的图打开，图组里的可以接着切；Esc 关掉，页面恢复滚动", () => {
    const body = render(
      `${fence("tree 甲", "[1,2]")}\n${fence("list 乙", "[1,2]")}`,
      true
    );
    const svg = body.querySelector(".md-gallery-item svg") as SVGSVGElement;
    svg.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const overlay = document.querySelector(".md-lightbox") as HTMLElement;
    expect(overlay).not.toBeNull();
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(overlay.querySelector(".md-lightbox-caption")?.textContent).toBe(
      "甲"
    );
    expect(overlay.querySelector(".md-lightbox-count")?.textContent).toBe(
      "1 / 2"
    );

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    expect(overlay.querySelector(".md-lightbox-caption")?.textContent).toBe(
      "乙"
    );

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(document.querySelector(".md-lightbox")).toBeNull();
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("单独一张：没有切换按钮和计数；点任意处关掉", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 100 50");
    openLightbox([{ media: svg, caption: "" }], 0);
    const overlay = document.querySelector(".md-lightbox") as HTMLElement;
    expect(overlay.querySelector(".md-lightbox-nav")).toBeNull();
    expect(
      (overlay.querySelector(".md-lightbox-foot") as HTMLElement).hidden
    ).toBe(true);
    overlay.click();
    expect(isLightboxOpen()).toBe(false);
  });

  it("头像：按给的大小、圆形显示，不看原图多大", () => {
    const image = new Image();
    image.src = "/img/pub/avatar/2026/12/0123456789abcdef0123456789abcdef.webp";
    openLightbox(
      [
        {
          media: image,
          caption: "",
          size: { width: 320, height: 320 },
          round: true,
        },
      ],
      0
    );
    const shown = document.querySelector(
      ".md-lightbox-media"
    ) as HTMLImageElement;
    expect(shown.src).toBe(image.src);
    expect(shown.classList.contains("is-round")).toBe(true);
    expect(shown.style.width).toBe("320px");
    expect(shown.style.height).toBe("320px");
  });

  it("编辑器预览里点图不打开（点图是为了拖大小）", () => {
    const preview = document.createElement("div");
    preview.className = "bytemd-preview";
    document.body.appendChild(preview);
    cleanups.push(() => preview.remove());
    const plugin = markdownFigures();
    const body = document.createElement("div");
    body.innerHTML = getProcessor({ plugins: [plugin] })
      .processSync(fence("tree", "[1]"))
      .toString();
    preview.appendChild(body);
    const off = plugin.viewerEffect?.({
      markdownBody: body,
      file: {} as never,
    });
    cleanups.push(() => typeof off === "function" && off());
    body
      .querySelector("svg")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(isLightboxOpen()).toBe(false);
  });
});

describe("工具栏「画图」", () => {
  it("「示例组」插入两个紧挨着的代码块，渲染出来是一个图组", () => {
    let text = "";
    const editor = {
      getCursor: () => ({ line: 0, ch: 0 }),
      getLine: () => "",
      replaceSelection: (value: string) => (text += value),
      focus: () => undefined,
    };
    const menu = markdownFigures().actions?.[0];
    expect(menu?.title).toBe("画图");
    const handler = menu?.handler;
    const group =
      handler?.type === "dropdown"
        ? handler.actions.find((action) => action.title === "示例组")
        : undefined;
    expect(group).toBeDefined();
    if (group?.handler?.type === "action") {
      group.handler.click({ editor } as never);
    }
    const gallery = render(text).querySelector(".md-gallery") as HTMLElement;
    expect(
      Array.from(gallery.querySelectorAll<HTMLElement>(".md-gallery-item")).map(
        (item) => item.dataset.caption
      )
    ).toEqual(["示例 1", "示例 2"]);
  });

  it("「图」插入一张带权值的有向图", () => {
    let text = "";
    const editor = {
      getCursor: () => ({ line: 0, ch: 0 }),
      getLine: () => "",
      replaceSelection: (value: string) => (text += value),
      focus: () => undefined,
    };
    const handler = markdownFigures().actions?.[0]?.handler;
    const graph =
      handler?.type === "dropdown"
        ? handler.actions.find((action) => action.title === "图")
        : undefined;
    if (graph?.handler?.type === "action") {
      graph.handler.click({ editor } as never);
    }
    const body = render(text);
    expect(body.querySelectorAll("circle.md-dg-node")).toHaveLength(4);
    expect(body.querySelectorAll("path.md-dg-arrow")).toHaveLength(3);
    expect(body.querySelectorAll("text.md-dg-weight")).toHaveLength(3);
  });
});

describe("卡片里的摘要", () => {
  it("zoom: false 时点图不打开大图（点卡片是打开整篇）", () => {
    const plugin = markdownFigures({ zoom: false });
    const body = document.createElement("div");
    body.innerHTML = getProcessor({ plugins: [plugin] })
      .processSync(fence("tree", "[1]"))
      .toString();
    document.body.appendChild(body);
    const off = plugin.viewerEffect?.({
      markdownBody: body,
      file: {} as never,
    });
    cleanups.push(() => {
      if (typeof off === "function") off();
      body.remove();
    });
    body
      .querySelector("svg")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(isLightboxOpen()).toBe(false);
    expect(body.classList.contains("no-zoom")).toBe(true);
  });

  it("图组的框可以压矮：卡片里用 CSS 变量 --md-gallery-max-height 设成 160", () => {
    expect(galleryMaxHeight("", 1000)).toBe(600);
    expect(galleryMaxHeight(" 160px", 1000)).toBe(160);
    // 屏幕太矮时还是按屏幕高度的六成
    expect(galleryMaxHeight("160px", 200)).toBe(120);
    expect(galleryMaxHeight("none", 1000)).toBe(600);
    expect(galleryBox(260, [{ width: 800, ratio: 1 }], 160)).toEqual({
      width: 260,
      height: 160,
      items: [{ width: 160, height: 160 }],
    });
  });
});

describe("拖动改大小：写回源码", () => {
  const editorWith = (initial: string) => {
    let text = initial;
    const toPos = (index: number) => {
      const before = text.slice(0, index).split("\n");
      return { line: before.length - 1, ch: before[before.length - 1].length };
    };
    const toIndex = (pos: { line: number; ch: number }) =>
      text
        .split("\n")
        .slice(0, pos.line)
        .reduce((sum, line) => sum + line.length + 1, 0) + pos.ch;
    return {
      get text() {
        return text;
      },
      getValue: () => text,
      posFromIndex: toPos,
      replaceRange(
        value: string,
        from: { line: number; ch: number },
        to?: { line: number; ch: number }
      ) {
        const start = toIndex(from);
        text =
          text.slice(0, start) + value + text.slice(to ? toIndex(to) : start);
      },
    };
  };

  it("按图上记的位置改宽度；双击去掉宽度；对不上时不动", () => {
    const source = "一段话\n\n![树](/img/a.png)\n";
    const img = render(source).querySelector("img") as HTMLImageElement;
    const editor = editorWith(source);
    expect(writeImageWidth(editor, img, 240)).toBe(true);
    expect(editor.text).toBe("一段话\n\n![树|240](/img/a.png)\n");

    const resized = render(editor.text).querySelector(
      "img"
    ) as HTMLImageElement;
    expect(writeImageWidth(editor, resized, null)).toBe(true);
    expect(editor.text).toBe(source);

    const stale = editorWith("改过了");
    expect(writeImageWidth(stale, img, 100)).toBe(false);
    expect(stale.text).toBe("改过了");
  });
});
