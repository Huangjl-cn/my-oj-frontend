<div align="center">

# MyOJ 前端

**一个像 LeetCode 一样的在线编程判题平台 · Web 前端**

刷题、写代码、看判题结果，有一只会陪你做题的 AI 鸭鸭；出题人可以在页面上写用例、用标程生成答案。

[![CI](https://github.com/Huangjl-cn/my-oj-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Huangjl-cn/my-oj-frontend/actions/workflows/ci.yml)
![Vue](https://img.shields.io/badge/Vue-3-42b883)
![Vite](https://img.shields.io/badge/Vite-6-646cff)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6)
![Monaco Editor](https://img.shields.io/badge/Monaco%20Editor-0.41-0078d4)

[功能](#功能) · [快速开始](#快速开始) · [常用命令](#常用命令) · [项目结构](#项目结构) · [部署](#ci-和部署) · [相关仓库](#相关仓库)

</div>

---

## 目录

- [系统组成](#系统组成)
- [功能](#功能)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [常用命令](#常用命令)
- [对接后端接口](#对接后端接口)
- [项目结构](#项目结构)
- [CI 和部署](#ci-和部署)
- [相关仓库](#相关仓库)

## 系统组成

MyOJ 由三个仓库组成，本仓库是浏览器里看到的部分：

```mermaid
flowchart LR
    U["浏览器"] --> F["my-oj-frontend<br/>Vue 3 + Monaco（本仓库）"]
    F -- "/api" --> B["my-oj-backend<br/>Spring Boot：题目、判题、AI 陪练"]
    B -- "签名请求" --> S["my-oj-sandbox<br/>Docker 里编译、运行代码"]
    B --> D[("MySQL")]
```

## 功能

**刷题**

- **题库**：按专题、难度筛选和搜索，「只看还没通过的」，进度环和各难度的完成情况；「继续上次」直接回到最近写过的题。
- **做题页**：题面、编辑器、AI 陪练三栏，宽度可拖动。
  - 编辑器是 Monaco，支持 Java、C++、Go、Python、JavaScript，有补全（含链表 `ListNode`、二叉树 `TreeNode` 的字段）、格式化（JavaScript）、深浅色主题。
  - 代码按「用户 + 题目 + 语言」自动存草稿，保留 7 天，换设备前记得提交。
  - 提交后显示排队位置和判题进度；没通过时给出第几个用例、输入、预期和实际输出，大用例可以下载全文；通过后显示同语言超过了多少人。
  - 我的提交、公开提交、题解在题面那一栏切换查看。
- **题单和收藏**：每人一个「我的收藏」，可以自建题单，管理员维护官方题单。
- **笔记**：挂在题上或自由的笔记，卡片墙浏览、按标签筛选、搜索，Markdown 和公式。
- **学习统计**：做题日历、通过数、各专题和难度的进度、提交结果分布、最常卡住的专题。

**AI 陪练（鸭鸭）**

- 做题页的陪练伙伴，费用走你自己的 DeepSeek API Key。
- 提示分档：不插手、搭把手、手把手，以及看答案；越往后说得越多、能帮你改的代码越多。
- 能看你的代码、查提交记录、读写你的笔记；改代码和改笔记都先预览，你接受了才生效。
- 提交后鸭鸭会对结果做出反应；能看到每一轮的完整轨迹（发给模型的内容、工具调用、耗时）。

**出题和管理**

- **出题**：Markdown 题面；声明输入参数和输出类型（整数、长整数、小数、布尔值、字符串、各种数组、链表、二叉树）；用例逐个写或上传 zip（`1.in` / `1.out`），输入框会实时检查格式；用标程一键生成或核对预期输出。
- **审核**：普通用户发的题要管理员审核通过才进题库。
- **管理**：题目管理、用户管理。

## 技术栈

| 技术 | 用途 |
|---|---|
| [Vue 3](https://vuejs.org/)（Composition API，`<script setup>`）| 框架 |
| [Vite 6](https://vite.dev/) + TypeScript 5.6（`vue-tsc` 类型检查） | 构建 |
| Vue Router 4、Vuex 4、Axios | 路由、状态、请求 |
| [Monaco Editor](https://microsoft.github.io/monaco-editor/) 0.41 | 代码编辑器（按需组装，只打包用到的语言） |
| [ByteMD](https://github.com/bytedance/bytemd) + KaTeX + highlight.js | Markdown 编辑和显示、公式、代码高亮 |
| [openapi-typescript-codegen](https://github.com/ferdikoomen/openapi-typescript-codegen) | 按后端 OpenAPI 生成接口代码（`generated/`） |
| [Vitest 3](https://vitest.dev/)（jsdom）、ESLint、Prettier | 单测、代码检查、格式 |

界面组件是自己写的（`src/components/ui/`），Arco Design 只用了消息提示。

## 快速开始

**前置条件**：Node.js 22（和 CI 一致）、npm；本地跑着 [my-oj-backend](https://github.com/Huangjl-cn/my-oj-backend)（默认 `127.0.0.1:8102`，它的 README 里有一键启动开发数据库的命令）。

```bash
git clone https://github.com/Huangjl-cn/my-oj-frontend.git
cd my-oj-frontend
npm ci            # 按 package-lock.json 安装依赖
npm run serve     # 开发服务 http://localhost:8080，/api 转发到 127.0.0.1:8102
```

后端的开发库第一次启动时会建一个管理员 `admin / 12345678`，用它登录就能出题。后端默认用模拟沙箱（判题结果是假的），要真的跑代码需要再启动 [my-oj-sandbox](https://github.com/Huangjl-cn/my-oj-sandbox)。

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run serve` | 开发服务（端口 8080） |
| `npm run build` | 先 `vue-tsc` 类型检查，再构建，产物在 `deploy/oj-frontend/dist` |
| `npm run type-check` | 只做类型检查（包括模板） |
| `npm run lint` / `npm run lint:fix` | ESLint 检查 `src`、`tests`，带 Prettier 规则 / 自动修复 |
| `npm run format` | Prettier 格式化 `src` |
| `npm run test:unit` | Vitest 单元测试（`tests/unit/*.spec.ts`）；单个文件：`npm run test:unit tests/unit/<文件>.spec.ts` |
| `npm run generate:api` | 按后端的 OpenAPI 重新生成 `generated/`（后端要先在 8102 跑起来） |

开发服务、构建和 Vitest 的配置都在 `vite.config.mts`。

## 对接后端接口

接口代码由后端的 OpenAPI 文档生成，放在 `generated/`，不要手改：

```bash
npm run generate:api
```

- 返回格式统一是 `{ code, data, message }`，`code === 0` 才是成功。
- 后端的 `Long`（各种 id）序列化成字符串，应用里统一用 `ApiId`（`src/services/apiId.ts`）。
- AI 陪练的聊天是 SSE 流，生成的客户端读不了，走 `src/services/companion*.ts`。
- 各功能的接口约定在后端仓库的 [docs/frontend/](https://github.com/Huangjl-cn/my-oj-backend/tree/master/docs/frontend)。

## 项目结构

```
src/
├── views/            # 页面：problem（题库、做题页）、question（出题、管理、提交记录）、list（题单）、note、user（登录、统计、个人中心）
├── components/
│   ├── editor/       # Monaco 编辑器：按需组装、补全、主题、判题读写库的类型
│   ├── companion/    # AI 陪练：面板、鸭鸭、改代码 / 改笔记的预览卡片、轨迹
│   ├── problem/      # 做题页的题面、判题结果条、提交详情等
│   ├── question/     # 出题页：参数定义、用例表格、标程面板
│   └── ui/           # 自己写的基础组件（输入框、下拉、分页……）
├── composables/      # 页面逻辑：useCompanion、useJudgeCases、useMyProgress……；problem/ 下是做题页的 useJudge（提交和轮询）、useProblemEditor（草稿）
├── services/         # 接口适配和纯函数：判题结果、用例文本检查、草稿、题单、笔记……
├── router/ access/   # 路由和权限
├── store/            # Vuex（登录用户）
└── styles/           # 设计变量、代码配色、Monaco 浮层样式
generated/            # 按 OpenAPI 生成的接口代码
tests/unit/           # Vitest 单元测试
deploy/oj-frontend/   # nginx.conf（部署时同步到服务器）和构建产物
```

开发约定（设计规范、各模块的实现要点、注意事项）见 [CLAUDE.md](./CLAUDE.md)。

## CI 和部署

- **每次 push 和 PR**：`.github/workflows/ci.yml` 跑 Lint、格式检查、单元测试、类型检查和构建。
- **合进 master**：`.github/workflows/deploy.yml` 构建后，在 GitHub 的 `production` 环境里批准，就会用 SSH 发到服务器。服务器上的部署脚本在后端仓库的 `deploy/server/deploy.sh`：把新版本放进版本目录、原子切换、reload nginx，出问题时切回上一版。
- **重新部署旧提交**：Actions → Deploy → Run workflow，填提交号。

## 相关仓库

| 仓库 | 说明 |
|---|---|
| [my-oj-backend](https://github.com/Huangjl-cn/my-oj-backend) | 后端：题目、判题调度、AI 陪练、部署脚本 |
| [my-oj-sandbox](https://github.com/Huangjl-cn/my-oj-sandbox) | 代码沙箱：在 Docker 容器里隔离编译、运行用户代码 |
