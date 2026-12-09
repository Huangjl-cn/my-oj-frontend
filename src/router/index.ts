import { createRouter, createWebHistory } from "vue-router";
import { routes } from "@/router/routes";
import { titleAfterNavigation } from "@/router/pageTitle";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

// 每个页面在浏览器标签上有自己的标题（「题库 · MyOJ」）；做题页加载完题目再换成题名
router.afterEach((to, from, failure) => {
  if (failure) return;
  const title = titleAfterNavigation(to, from);
  if (title != null) document.title = title;
});

export default router;
