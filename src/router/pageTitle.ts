import type { RouteLocationNormalized } from "vue-router";

/** 整站标题：介绍页用它，index.html 的 <title> 也是它（搜索结果里显示的那一行） */
export const SITE_TITLE = "MyOJ · 在线编程练习与评测平台";

type TitleRoute = Pick<RouteLocationNormalized, "name" | "meta">;

/**
 * 页面标题「题库 · MyOJ」：名字取路由的 meta.title，没有就用路由名；
 * meta.title 是空字符串的页面（介绍页）用整站标题。
 */
export const pageTitle = (route: TitleRoute): string => {
  const { title } = route.meta;
  const name =
    typeof title === "string"
      ? title
      : typeof route.name === "string"
      ? route.name
      : "";
  return name ? `${name} · MyOJ` : SITE_TITLE;
};

/**
 * 跳转后要换成的标题；只改了查询参数（换一篇笔记、题库翻页）时返回 null，
 * 留着页面自己设的标题（做题页加载完换成题名）。
 */
export const titleAfterNavigation = (
  to: TitleRoute & Pick<RouteLocationNormalized, "path">,
  from: Pick<RouteLocationNormalized, "path" | "matched">
): string | null =>
  from.matched.length > 0 && to.path === from.path ? null : pageTitle(to);
