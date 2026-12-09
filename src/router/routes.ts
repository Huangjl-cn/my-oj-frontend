import { RouteRecordRaw } from "vue-router";
import ACCESS_ENUM from "@/access/accessEnum";

const UserLayout = () => import("@/layouts/UserLayout.vue");
const UserLoginView = () => import("@/views/user/UserLoginView.vue");
const UserRegisterView = () => import("@/views/user/UserRegisterView.vue");
const UserForgotView = () => import("@/views/user/UserForgotView.vue");
const NoAuthView = () => import("@/views/NoAuthView.vue");
const AddQuestionView = () => import("@/views/question/AddQuestionView.vue");
const ManageQuestionView = () =>
  import("@/views/question/ManageQuestionView.vue");
const ProblemView = () => import("@/views/problem/ProblemView.vue");
const ProblemsView = () => import("@/views/problem/ProblemsView.vue");
const QuestionSubmitView = () =>
  import("@/views/question/QuestionSubmitView.vue");
const UserManageView = () => import("@/views/user/UserManageView.vue");
const ImageManageView = () => import("@/views/image/ImageManageView.vue");
const LearningStatsView = () => import("@/views/user/LearningStatsView.vue");
const QuestionListsView = () => import("@/views/list/QuestionListsView.vue");
const QuestionListView = () => import("@/views/list/QuestionListView.vue");
const NotesView = () => import("@/views/note/NotesView.vue");
const MessagesView = () => import("@/views/message/MessagesView.vue");
const UserProfileView = () => import("@/views/user/UserProfileView.vue");
const UserHomeView = () => import("@/views/user/UserHomeView.vue");
const ReportManageView = () => import("@/views/chat/ReportManageView.vue");
const FeedbackManageView = () =>
  import("@/views/question/FeedbackManageView.vue");
const WelcomeView = () => import("@/views/welcome/WelcomeView.vue");

export const routes: Array<RouteRecordRaw> = [
  {
    path: "/user",
    name: "用户",
    component: UserLayout,
    children: [
      {
        path: "/user/login",
        name: "用户登录",
        component: UserLoginView,
      },
      {
        path: "/user/register",
        name: "用户注册",
        component: UserRegisterView,
      },
      {
        path: "/user/forgot",
        name: "找回密码",
        component: UserForgotView,
      },
    ],
    // layout: "bare"：不套 AppLayout（没有左侧图标栏和页脚），页面自己铺满窗口
    meta: {
      hideInMenu: true,
      layout: "bare",
    },
  },
  {
    // 介绍页：没登录的人打开首页时会被带到这里（见 access/welcome.ts）
    path: "/welcome",
    name: "介绍",
    component: WelcomeView,
    meta: {
      hideInMenu: true,
      layout: "bare",
      // 空：标题用整站标题（pageTitle.ts）
      title: "",
    },
  },
  {
    path: "/",
    name: "题库",
    component: ProblemsView,
    meta: {
      queryState: true,
    },
  },
  {
    path: "/questions",
    name: "浏览题目",
    component: ProblemsView,
    meta: {
      hideInMenu: true,
      queryState: true,
      title: "题库",
    },
  },
  {
    path: "/problem/:id",
    name: "做题",
    component: ProblemView,
    meta: {
      hideInMenu: true,
      fullHeight: true,
    },
  },
  {
    path: "/question_submit",
    name: "浏览题目提交",
    component: QuestionSubmitView,
  },
  {
    path: "/lists",
    name: "题单",
    component: QuestionListsView,
    meta: {
      access: ACCESS_ENUM.USER,
    },
  },
  {
    path: "/lists/:id",
    name: "题单详情",
    component: QuestionListView,
    props: (route) => ({ id: String(route.params.id) }),
    meta: {
      access: ACCESS_ENUM.USER,
      hideInMenu: true,
    },
  },
  {
    path: "/notes",
    name: "笔记",
    component: NotesView,
    meta: {
      access: ACCESS_ENUM.USER,
      // 选中的笔记在 ?id= 里，换笔记不重建页面；页面铺满，列表和编辑区各自滚动
      queryState: true,
      fullHeight: true,
    },
  },
  {
    path: "/messages",
    name: "消息",
    component: MessagesView,
    meta: {
      access: ACCESS_ENUM.USER,
      // 打开的会话在 ?c= 里，换会话不重建页面；页面铺满，列表和聊天各自滚动
      queryState: true,
      fullHeight: true,
    },
  },
  {
    path: "/stats",
    name: "学习统计",
    component: LearningStatsView,
    meta: {
      access: ACCESS_ENUM.USER,
    },
  },
  {
    path: "/my/question",
    name: "我的题目",
    component: ManageQuestionView,
    props: { scope: "mine" },
    meta: {
      access: ACCESS_ENUM.USER,
    },
  },
  {
    path: "/add/question",
    name: "创建题目",
    component: AddQuestionView,
    meta: {
      access: ACCESS_ENUM.USER,
    },
  },
  {
    path: "/update/question",
    name: "更新题目",
    component: AddQuestionView,
    meta: {
      access: ACCESS_ENUM.USER,
      hideInMenu: true,
    },
  },
  {
    path: "/manage/question/",
    name: "管理题目",
    component: ManageQuestionView,
    props: { scope: "all" },
    meta: {
      access: ACCESS_ENUM.ADMIN,
    },
  },
  {
    path: "/manage/user",
    name: "用户管理",
    component: UserManageView,
    meta: {
      access: ACCESS_ENUM.ADMIN,
    },
  },
  {
    path: "/manage/image",
    name: "图片管理",
    component: ImageManageView,
    meta: {
      access: ACCESS_ENUM.ADMIN,
    },
  },
  {
    path: "/manage/feedback",
    name: "题目反馈",
    component: FeedbackManageView,
    meta: {
      access: ACCESS_ENUM.ADMIN,
      // 看哪一栏在 ?status= 里
      queryState: true,
    },
  },
  {
    path: "/manage/report",
    name: "举报处理",
    component: ReportManageView,
    meta: {
      access: ACCESS_ENUM.ADMIN,
      // 看哪一栏在 ?status= 里
      queryState: true,
    },
  },
  {
    // 个人主页：资料、做题记录、出的题、和我比（?tab= 是打开哪一栏）
    path: "/u/:id",
    name: "个人主页",
    component: UserHomeView,
    meta: {
      access: ACCESS_ENUM.USER,
      hideInMenu: true,
      queryState: true,
    },
  },
  {
    path: "/profile",
    name: "个人中心",
    component: UserProfileView,
    meta: {
      access: ACCESS_ENUM.USER,
      hideInMenu: true,
    },
  },
  {
    path: "/noAuth",
    name: "无权限",
    component: NoAuthView,
    meta: {
      hideInMenu: true,
    },
  },
];
