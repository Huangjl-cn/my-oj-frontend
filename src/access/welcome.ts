import ACCESS_ENUM from "@/access/accessEnum";

type UserWithRole = { userRole?: string } | null | undefined;

/** 没登录：没有用户、没有角色，或者角色是「未登录」 */
export const isGuestUser = (user: UserWithRole) =>
  !user || !user.userRole || user.userRole === ACCESS_ENUM.NOT_LOGIN;

/**
 * 没登录的人打开首页时先看介绍页（/welcome）；登录了的人照常进题库。
 * 带筛选条件的首页链接（?tag=… 之类）是别人分享的题目列表，不拦。
 */
export const shouldShowWelcome = (
  to: { path: string; query: Record<string, unknown> },
  user: UserWithRole
) => to.path === "/" && Object.keys(to.query).length === 0 && isGuestUser(user);
