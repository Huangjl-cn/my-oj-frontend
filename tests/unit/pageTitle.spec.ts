import { describe, expect, it } from "vitest";
import type { RouteLocationNormalized } from "vue-router";
import { routes } from "@/router/routes";
import {
  pageTitle,
  SITE_TITLE,
  titleAfterNavigation,
} from "@/router/pageTitle";
import indexHtml from "../../index.html?raw";

const route = (
  path: string,
  name?: string,
  meta: Record<string, unknown> = {}
) =>
  ({ path, name, meta, matched: [{}] } as unknown as RouteLocationNormalized);

const start = { path: "/", matched: [] } as unknown as RouteLocationNormalized;

describe("pageTitle", () => {
  it("uses the route name", () => {
    expect(pageTitle(route("/notes", "笔记"))).toBe("笔记 · MyOJ");
  });

  it("prefers meta.title, and an empty one means the site title", () => {
    expect(pageTitle(route("/questions", "浏览题目", { title: "题库" }))).toBe(
      "题库 · MyOJ"
    );
    expect(pageTitle(route("/welcome", "介绍", { title: "" }))).toBe(
      SITE_TITLE
    );
  });

  it("falls back to the site title without a name", () => {
    expect(pageTitle(route("/nowhere"))).toBe(SITE_TITLE);
  });

  it("matches index.html", () => {
    expect(indexHtml).toContain(`<title>${SITE_TITLE}</title>`);
  });

  it("gives the welcome page the site title and both 题库 routes the same one", () => {
    const byPath = (path: string) => {
      const found = routes.find((item) => item.path === path);
      if (!found) throw new Error(path);
      return route(path, String(found.name), found.meta ?? {});
    };
    expect(pageTitle(byPath("/welcome"))).toBe(SITE_TITLE);
    expect(pageTitle(byPath("/"))).toBe("题库 · MyOJ");
    expect(pageTitle(byPath("/questions"))).toBe("题库 · MyOJ");
  });
});

describe("titleAfterNavigation", () => {
  it("sets the title on the first navigation, even to /", () => {
    expect(titleAfterNavigation(route("/", "题库"), start)).toBe("题库 · MyOJ");
  });

  it("sets it when the path changes", () => {
    expect(
      titleAfterNavigation(route("/problem/1", "做题"), route("/", "题库"))
    ).toBe("做题 · MyOJ");
  });

  it("keeps the page's own title when only the query changes", () => {
    expect(
      titleAfterNavigation(route("/notes", "笔记"), route("/notes", "笔记"))
    ).toBeNull();
  });
});
