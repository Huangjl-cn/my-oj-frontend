# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run serve              # Vite dev server on port 8080
npm run build              # vue-tsc type check, then vite build (no sourcemaps, outputs to deploy/oj-frontend/dist)
npm run type-check         # vue-tsc only (checks templates too)
npm run lint               # ESLint (src, tests, vite.config.mts); lint:fix to auto-fix
npm run format             # Prettier format all src/**/*.{ts,vue,css}
npm run test:unit          # Vitest unit tests (tests/unit/*.spec.ts, jsdom, globals on)
npm run generate:api       # Regenerate API client from backend OpenAPI spec (requires backend running on :8102)
```

- **Unit tests exist** in `tests/unit/`: `questionSubmit.spec.ts` (judge-info adaptation), `questionSubmitPolling.spec.ts` (poller, uses fake timers), `questionJudgeCase.spec.ts` (parameter definitions), `judgeCaseText.spec.ts` (value checks incl. LeetCode-style lists / trees, error positions, one-line input), `judgeCaseFiles.spec.ts` (zip read / write, .in / .out pairing), `useJudgeCases.spec.ts` (loading big cases, save payload, statuses, standard runs), `questionJudgeConfig.spec.ts` (judge config normalization), `questionProgress.spec.ts` (submission → progress state, acceptance rate), `questionStarterCode.spec.ts` (language options + starter code, short language names for lists), `pageSize.spec.ts` (rows that fit a height, page to land on after a size change, saved choice), `welcome.spec.ts` (who gets the welcome page), `dive.spec.ts` (潜入题海: water timing and edge, bubble rate / spawning / rising, one dive at a time), `seaScene.spec.ts` (token colors, brightness → color table, moon kept above the text, render scale, duck shape), `questionDraft.spec.ts` (draft management), `useTheme.spec.ts`, `companionStream.spec.ts` (SSE parsing + stream errors), `codeEditProposal.spec.ts` (applying AI code edits, card status, line counts), `useCompanion.spec.ts` (companion state, level suggestions, model / thinking switch, collapsed thinking, services mocked), `petPlacement.spec.ts` (pet position/size clamping + storage parsing), `editorSelection.spec.ts` (selected line range), `useProblemEditor.spec.ts` (language pick, drafts, reset), `problemNavigation.spec.ts` (prev / next across pages), `difficulty.spec.ts`, `dateTime.spec.ts` (relative time, compact numbers), `apiConfig.spec.ts`, `apiId.spec.ts`, `checkAccess.spec.ts`, `userSummary.spec.ts`, `userRole.spec.ts`, `duckPoses.spec.ts` (mascot poses, wing angles, face shapes), `usePetBehavior.spec.ts` (pet states over time, fake timers), `useDuckFlight.spec.ts`, `learningStats.spec.ts` (stats normalization, bar widths, attempt wording, busiest hours, calendar summary, sparkline, verdict segments), `questionList.spec.ts` (list normalization, move up / down, form checks), `useFavorites.spec.ts` (optimistic star, rollback on failure), `note.spec.ts` (Obsidian markdown / file names / URI, snippets, appending with one retry on a conflict, card excerpts, column dealing), `useNoteEditor.spec.ts` (autosave, saving again, conflicts, retry), `companionNotes.spec.ts` (duck's note proposals: normalizing, wording, preview / apply / reject calls), `lineDiff.spec.ts` (line diffs on proposals), `monacoCompletions.spec.ts` (editor keyword / word completions), `questionReview.spec.ts` (review status, filter, approve / reject calls), `companionTrace.spec.ts` (trace normalizing, rows per turn, toggles, search, timeline layout, tool parameter schema), `jsonTree.spec.ts` (collapsible JSON: children, key quoting, one-line previews), `floatingTip.spec.ts` (tooltip placement, flipping, clamping, hover in a clipping panel), `image.spec.ts` (sizes, compressed dimensions, file names / alt text, external images, image space and cleanup wording, limit forms in MB, upload errors), `imageUpload.spec.ts` (editor placeholder → image, failed uploads, a deleted placeholder; lazy Markdown images; 图组 uploads on adjacent lines, a pasted screenshot's width from the screen scale), `markdownFigures.spec.ts` (`|300` sizes and rewriting them in the source, tree / list / grid parsing and the tree layout, drawn SVG and the error fallback, which images / diagrams form a gallery, the gallery box size and switching, the lightbox, resize writing back to the source), `chat.spec.ts` (conversation normalizing, badge + title count, previews, list times, composer lock, timeline: time rows / runs / unread line, merging pending and sent messages, recall window, code blocks and links, drafts), `realtime.spec.ts` (push channel: one connection, parsed events, browser retry vs. our backoff, `denied` stops it), `problemLayout.spec.ts` (problem page column widths, the collapsed statement rail, drag-to-collapse snapping), `listWidth.spec.ts` (draggable list width: limits, saved width, reset), `chatCards.spec.ts` (card normalizing and previews, both people's question status, who may get which card, a lone site link → card, share candidates), `emoji.spec.ts` (emoji data / Chinese search / recent, big emoji, effects, reactions one per person, stickers in sync with the backend, removed messages, muted / paused composer), `userHome.spec.ts` (home and comparison normalizing, solved-time wording, report normalizing), `account.spec.ts` (SHA-256 against Node's crypto, the proof-of-work answer is the first one that qualifies, register step / password checks, which register step an error sends you back to, the nickname / confirm fields the backend still gets, last-login wording, login solving a challenge after 42800, codes carrying the answer), `presence.spec.ts` (online status: normalizing, wording, push events, one shared state that reloads on ready / friend / my own switch and is cleared on logout). Run one file via `npm run test:unit tests/unit/<file>.spec.ts`.
- The dev server (and `vite preview`) proxies `/api` to `http://127.0.0.1:8102` and `/img/` to the backend's `/api/image/raw/` (configured in `vite.config.mts`).
- If the dev server shows stale results, kill `node` processes and restart `npm run serve`.
- Env values come from `import.meta.env` (e.g. `BASE_URL`); there is no `process.env` in app code.
- Tests use Vitest's `vi.*` API (`vi.fn`, `vi.mock`, fake timers). A mock factory for a module with a default export must return `{ default: ... }`; use `importOriginal` instead of `requireActual`.

## Package Manager

npm only: `package-lock.json` is the lockfile (`npm ci` to install). Do not add a `yarn.lock` or `pnpm-lock.yaml`.

## Tech Stack

- **Framework:** Vue 3 (Composition API, `<script setup lang="ts">`)
- **Build:** Vite 6 (`@vitejs/plugin-vue`) + TypeScript ~5.6, type-checked by `vue-tsc`
- **UI Library:** own components in `src/components/ui/` (`AppIcon`, `UiInput` — `type="password"` gets an eye button that shows the text, so new passwords are typed once —, `UiSelect` — a custom listbox, not a native `<select>`: the list is teleported to `body` so dialogs and panels don't clip it, arrow keys / Enter / Esc / letter jump work, `size="sm"` is the toolbar pill — `UiNumberInput` — `optional` lets it be emptied: it emits `clear` instead of refilling a number on blur —, `UiTagInput`, `UiSwitch`, `UiSegmented` — as wide as its options, also inside grids —, `UiPagination` — page buttons centered, optional 每页条数 select on the right via `sizeOptions` / `sizeValue` / `size-change`). Arco Design Vue is only used for `message` toasts (styled by `src/styles/arco.css`); no Arco components are registered
- **Fonts:** Geist / Geist Mono (`@fontsource-variable/*`, self-hosted); Chinese falls back to system fonts. The one exception is the welcome slogan: `src/assets/fonts/slogan-serif.woff2` holds only its characters cut from Noto Serif CJK SC (思源宋体, OFL; ~6KB) — changing the slogan means re-running `scripts/build-slogan-font.mjs` (usage in its header)
- **State:** Vuex 4 (namespaced `user` module)
- **Router:** Vue Router 4 (`createWebHistory`)
- **HTTP:** Axios (`withCredentials: true`, interceptors in `src/plugins/axios.ts`)
- **Editor:** Monaco Editor, assembled on demand in `src/components/editor/monaco.ts` (java, javascript, typescript, python, cpp, go; features: core commands, find, suggest, snippets, parameter hints, hover, format)
- **Markdown:** ByteMD (`@bytemd/vue-next`) with plugin-gfm, plugin-highlight and plugin-math (formulas `$...$` / `$$...$$` rendered by KaTeX, `katex/dist/katex.css` imported by `MdViewer` / `MdEditor`); `MdEditor` uses ByteMD's and gfm's `zh_Hans` locales (JSON imports, hence `resolveJsonModule` in tsconfig)
- **Syntax highlighting:** `highlight.js` (direct dependency) — used by `CodeBlock.vue` and ByteMD's plugin-highlight; colors come from `styles/code.css`
- **Codegen:** `openapi-typescript-codegen` generates API client from OpenAPI spec into `generated/`
- **Tests:** Vitest 3 (jsdom), configured in `vite.config.mts`

## Project Structure

```
src/
├── access/               # Route-level permission guard (accessEnum, checkAccess, beforeEach guard)
├── components/
│   ├── common/ConfirmDialog.vue
│   ├── companion/        # AI 陪练（see "AI Companion" below）
│   │   ├── CompanionAvatar.vue      # 鸭鸭: line-art duck built from parts, one pose per mood / action; fill via --mascot-fill
│   │   ├── duck/duckPoses.ts + duckShapes.ts  # Pose table (eyes, beak, wing angles, motion, effects) and face shapes
│   │   ├── CompanionPet.vue         # Draggable / resizable pet (teleported to body) + speech bubble; pendulum swing while dragged
│   │   ├── DuckFlight.vue           # The duck flying between the editor and the panel header when the panel opens / closes
│   │   ├── CompanionPanel.vue       # Third panel on the problem page: header, messages, composer + toolbar
│   │   ├── ContextUsageRing.vue / HintLevelPicker.vue / ComposerPicker.vue (model + thinking chip) / ConversationMenu.vue / SelectionAskBox.vue
│   │   ├── CompanionMessageItem.vue / CodeEditPreviewBar.vue / AiSettingDialog.vue
│   │   ├── CodeEditCard.vue / NoteEditCard.vue / DiffLines.vue  # Proposal cards under a reply (+/− lines, expandable diff, 拒绝 / 接受)
│   │   ├── NoteProposalDialog.vue   # Preview of one note proposal (what changed / full text), apply
│   │   ├── SaveToNoteMenu.vue       # 「存进笔记」 under a reply: new note on this question, or append to one (no model call)
│   │   ├── trace/                   # 轨迹: CompanionTrace (overlay over the problem page), TraceTimeline (input / model / tool lanes), TraceDetail
│   ├── image/UserLimitDialog.vue  # 图片管理: one person's own upload limits
│   ├── chat/                # 消息: ChatPanel (head, ⋯ menu, request bar), ChatMessages (timeline, scroll), ChatComposer, MessageContent (code blocks, links),
│   │                        # ConversationRow, FriendsPanel (新朋友 + 全部好友), FindUserDialog, UserCard + UserCardPopover (click a name → 加好友 / 发消息),
│   │                        # 分享: cards/ (ChatCard frame + one body per type), ShareDialog (global 发给好友), ShareMenu (note / list: share, recipients, 收回),
│   │                        # CardPicker (the composer's +), CardViewer (note / submission / solution beside the chat), SharedPanel (分享过的),
│   │                        # 表情: EmojiPicker (search, groups, 最近使用, OJ 表情), StickerImage (OJ 表情 as SVG stamps), ChatEffects (🎉 ❤️ 🎆),
│   │                        # ReportDialog (global 举报), 在线状态: PresenceDot (green dot on an avatar), PresenceText (在线 / N 天前来过)
│   ├── editor/
│   │   ├── CodeBlock.vue        # Read-only highlighted code (highlight.js, 6 languages)
│   │   ├── CodeEditor.vue       # Monaco wrapper (format / getCursorInfo / collapseSelection / replaceAll, diff preview, selection events)
│   │   ├── monaco.ts            # Loads only the Monaco parts we use + sets up its workers (lazy-imported by CodeEditor)
│   │   ├── monacoCompletions.ts # Keyword + document-word completions for java / cpp / python / go (incl. ListNode / TreeNode of the sandbox judge library)
│   │   ├── ojTypes.ts           # Types of the sandbox judge library require("oj") (ListNode / TreeNode), given to Monaco's TypeScript service for JavaScript
│   │   ├── monacoThemes.ts      # myoj-light / myoj-dark editor themes (same colors as styles/code.css)
│   │   ├── MdEditor.vue / MdViewer.vue
│   │   ├── imageUpload.ts       # ByteMD plugin: paste / drop / toolbar image upload with an 「上传中…」 placeholder
│   │   ├── markdownImages.ts    # rehype: img gets loading="lazy", decoding="async", no referrer; reads / rewrites `![说明|300](…)` sizes
│   │   ├── markdownFigures.ts   # ByteMD plugin: image sizes, diagrams, galleries, lightbox, the 「画图」 toolbar menu (+ markdownFigures.css)
│   │   ├── markdownDiagrams.ts  # ```tree / ```list / ```grid: parsing, layout, SVG as hast
│   │   ├── markdownGallery.ts / markdownLightbox.ts / markdownResize.ts  # gallery box + switching, 点开看大图, drag-to-resize in the editor preview
│   ├── layout/
│   │   ├── AppRail.vue          # Left icon rail (bottom bar on narrow screens): 题库, 题单 / 笔记 / 学习统计 / 消息 (logged in), 提交记录, 出题 / 管理 menus, theme, account
│   │   ├── RailMenu.vue + railMenu.ts  # Rail popover menu
│   ├── problem/             # 题库页和做题页（PaneResizer：面板之间的拖动条，做题页和消息页共用；StatementRail：题面收起后的竖条）
│   │   ├── ProblemStatement.vue   # Title, facts (difficulty, rate, limits), tags, content, author
│   │   ├── MySubmissionList.vue / SubmissionDetail.vue
│   │   ├── VerdictDock.vue        # Judge result bar at the bottom of the editor panel
│   │   ├── ProblemListDrawer.vue  # List drawer over the statement panel
│   │   ├── DifficultyLabel.vue / ProblemStatusIcon.vue
│   ├── question/            # JudgeCaseTable / JudgeCaseDrawer / JudgeCaseStatus, StandardSolutionPanel, SubmissionRankRings, SubmissionDiagnosticPanel, admin details
│   ├── questionList/        # FavoriteButton (star), AddToListMenu (problem page), ListFormDialog (new / edit list)
│   ├── note/                # NoteEditor (autosave, conflict bar), ProblemNotes (problem page tab), ObsidianExport + ObsidianIcon
│   ├── ui/                  # AppIcon + icons.ts, UiInput, UiSelect, UiNumberInput, UiTagInput, UiSwitch, UiSegmented, UiPagination, JsonTree
│   └── user/                # AuthShell, AvatarPicker (+ AvatarCropDialog), UserAvatar, UserFormDialog, UserIdentity,
│                            # SubmitCalendar (props weeks / showStats), DifficultyBars (per-difficulty solved bars),
│                            # 账号: CodeButton (发送验证码 + 60s countdown), EmailBindDialog, TempPasswordDialog
├── composables/
│   ├── problem/useProblemEditor.ts   # Languages, starter code, local drafts (300ms debounce)
│   ├── problem/useJudge.ts           # Submit, queue polling, rank, verdict state
│   ├── problem/useMySubmissions.ts   # My submissions page + detail tabs with pollers
│   ├── problem/useProblemLayout.ts   # Draggable panel widths on the problem page (localStorage["myoj:problem-layout"])
│   ├── useJudgeCases.ts   # 出题页的用例和标程（see "Judge Cases" below）
│   ├── useMyProgress.ts   # Whole-library progress (GET /question/progress/my), shared by list and problem pages
│   ├── useFavorites.ts    # My favorite question ids (one shared set), optimistic toggle with rollback
│   ├── useNoteEditor.ts   # One note being edited: 1s autosave, version conflicts, retry
│   ├── useNoteSync.ts     # Broadcast when a note was written outside its editor (duck proposal applied, 存进笔记)
│   ├── usePendingReviews.ts / usePendingReports.ts  # Questions waiting for review / reports waiting (admins), shared by the rail and the manage pages
│   ├── useShare.ts / useReport.ts  # The global 发给好友 / 举报 dialogs (mounted in App.vue): openShare / openReport
│   ├── useRealtime.ts     # The push channel (one EventSource per tab, started / stopped by App.vue)
│   ├── useChat.ts / useFriends.ts  # Unread, conversations, loaded messages, drafts / friends, requests, blacklist (module-level)
│   ├── usePresence.ts     # Friends' online status (module-level, from /friend/presence + presence pushes)
│   ├── useListWidth.ts    # A page's draggable list width (PaneResizer), saved in localStorage
│   ├── useCompanion.ts / usePetPlacement.ts / usePetBehavior.ts (which pose the duck shows) / usePetLook.ts (eyes follow the mouse) / useDuckFlight.ts / useDismissable.ts / useTheme.ts
├── layouts/
│   ├── AppLayout.vue     # Rail + main area + ICP footer
│   └── UserLayout.vue    # Login / register
├── services/             # apiId, companion(+Stream, Notes, Trace), avatarCrop, codeEditProposal, image, jsonTree, lineDiff, learningStats, note, problemNavigation, questionDraft, questionList, questionReview,
│                         # questionJudgeCase, judgeCaseText, judgeCaseFiles, questionJudgeConfig, questionProgress, questionStarterCode,
│                         # questionSubmit, questionSubmitPolling, userSummary, chat, chatCards, share, friend, realtime,
│                         # emoji (data in constants/emojiData.ts, made by scripts/build-emoji-data.mjs), stickers, report, userHome, presence,
│                         # account (+ pow: SHA-256 proof of work, pow.worker + powRunner: solved off the main thread)
├── styles/
│   ├── tokens.css        # Design tokens (light + dark) and legacy aliases for old pages
│   ├── base.css          # Reset, typography, .panel, .btn, .icon-btn, [data-tip] tooltips
│   ├── code.css          # Theme-aware code colors (--code-*, --sx-*) and highlight.js token rules
│   ├── page.css          # Page skeleton for normal pages: .page, .page-head, .list-panel, .list-row, .field, .tag, .verdict-text
│   ├── arco.css          # Styles the Arco message toast (the only Arco piece left)
│   └── monaco.css        # Monaco's suggest / hover / parameter-hint widgets as our floating panels (imported by monaco.ts)
├── utils/                # dateTime (+ relative time, compact numbers), difficulty, editorSelection, userRole, copyText, pageSize
├── views/
│   ├── welcome/WelcomeView.vue    # 介绍页 (/welcome; guests opening / land here)
│   ├── image/ImageManageView.vue  # 图片管理 (/manage/image, admins)
│   ├── problem/ProblemsView.vue   # 题库 (/ and /questions)
│   ├── problem/ProblemView.vue    # 做题页 (/problem/:id)
│   ├── question/                  # AddQuestionView, ManageQuestionView (also /my/question with scope=mine), QuestionSubmitView
│   ├── list/                      # QuestionListsView (/lists), QuestionListView (/lists/:id)
│   ├── note/NotesView.vue         # 笔记 (/notes?id=)
│   ├── message/MessagesView.vue   # 消息 (/messages?c=)
│   ├── chat/ReportManageView.vue  # 举报处理 (/manage/report?status=, admins)
│   ├── user/                      # Login, Register, Forgot (/user/forgot), Profile, UserManage, LearningStats (/stats), UserHomeView (个人主页 /u/:id?tab=)
│   └── NoAuthView.vue
├── App.vue               # AppLayout, or a bare router-view for routes with meta.layout "bare" (/user/*, /welcome)
└── main.ts               # Fonts, styles, Arco message CSS, router, store, access guard

generated/               # Auto-generated API client — DO NOT EDIT (npm run generate:api)
```

## Design System

Gray canvas with floating white panels (gaps between them, no hairline-glued blocks), black / white / gray only. Color is used only for meaning: difficulty (`--easy` / `--medium` / `--hard`) and verdicts (`--success` / `--danger`). The one decorative exception is the icon rail: each item has its own `--tint-*` color (blue 题库, yellow 题单, violet 笔记, green 提交记录, orange 学习统计, rose 消息, pink 出题, teal 管理, indigo / amber theme toggle; light and dark values in `tokens.css`), set as `--tint` on the button and shown only on hover / keyboard focus (not on the ≤720px bottom bar, so a tap doesn't leave it colored; no scale with reduced motion). A new rail item gets a new tint. Prefer icons with `data-tip` tooltips over text labels where the meaning is obvious; keep text short.

- **Layout lines** (`tokens.css`, 版式): every page starts its first panel at `--page-top` (12px) and keeps `--page-right` (12px) to the window edge, panels are `--page-gap` (12px) apart; normal pages' `.page-head` is `--head-height` (80px) tall whether or not it has a `.head-sub` (one line, ellipsis); the problem page's bars are `--bar-height` (54px). Full-height pages (做题, 笔记) end `--page-bottom` (6px) above a `--foot-height` (28px) ICP footer. `AppRail` derives its padding from these: the duck is centered on the 54px bars (inside the panel's 1px border) and the avatar's bottom edge sits on the full-height panels' bottom edge. Use the variables, don't hard-code 12 / 16 / 54. On the notes page the list header is as tall as the editor's title row (40px), so the two titles line up.
- **Rows in one line share a height:** a button next to a 40px input is 40px too (e.g. 图片管理's 删除).
- **Confirm before anything that can't be undone:** deleting (questions, notes, lists, users, images, conversations, the AI Key), 立即清理, replacing code with the template, dropping a parameter that cases use — open `ConfirmDialog` (`tone="danger"`, the message says what goes and that it's gone for good, in one phrase). Things that can be undone or redone in a click (移出题单, removing a judge case — it has an undo toast) don't ask.
- **Copy:** hints, subtitles, empty states and toasts are one short phrase — say what it is or what to do, not how it works or why (「只有你能看到」, 「还没有笔记」, 「笔记之后改过，已重新对上」). No second sentence explaining mechanics; if something needs explaining, it belongs in docs, not under a title. Page titles that explain themselves get no subtitle.

- **Tokens** live in `src/styles/tokens.css` for light and `:root[data-theme="dark"]`: surfaces `--bg` (canvas), `--panel`, `--fill`, `--fill-strong`; lines `--line`, `--line-strong`; text `--ink`, `--body`, `--muted`, `--faint`; `--primary` is black in light mode and near-white in dark mode (`--on-primary` flips with it); radii `--radius-sm` 8 / `md` 12 / `lg` 18 / `xl` 22 / `pill`; `--shadow-panel`, `--shadow-float`, `--focus-ring`; motion `--motion-fast|standard|layout`, `--ease-out|in-out|drawer`.
- The bottom of `tokens.css` keeps **legacy aliases** (`--canvas`, `--hairline`, `--surface-soft`, `--surface-dark`, `--font-display`, `--error`, …) that a few companion components still use. New code uses the new names.
- **Shared classes** (`base.css`): `.panel` (white floating block), `.btn` / `.btn.primary` / `.btn.sm` (pills), `.icon-btn` (36px round, `.on` = pressed), `.num` (tabular numbers), `[data-tip]` tooltips (right by default, `.tip-up` / `.tip-down`; `.tip-end` / `.tip-start` align the tip with the element's right / left edge). They are drawn by `utils/floatingTip.ts` (installed in `main.ts`) in one `position: fixed` layer under `body`, so `overflow: hidden` panels and scrolling strips can't clip them; if the asked side doesn't fit the window the tip flips to the opposite side and is clamped inside. Shown on mouse hover and keyboard focus, never on touch; hidden on pointer down, scroll, resize and Esc.
- **Normal pages** (`page.css`): `div.page` grid → `.panel.page-head` (h1 + `.count`, `.head-end` actions) → `.panel.list-panel` (`.list-toolbar`, `.list-rows` with `.list-head` + `.list-row` grids whose columns each page defines, `.list-empty`, `.list-pager`). Filters apply as you type (300ms) — no 搜索 buttons. Row actions are icon buttons with `data-tip`. Forms use `.field` / `.field-label` + `Ui*` inputs and `.textarea`.
- **List rules** (a cell must never paint into its neighbour):
  - Every `.list-head` / `.list-row` cell has `min-width: 0` (grid items default to `min-width: auto` and refuse to shrink); text cells (`.cell-title`, `.cell-muted`, `.cell-faint`) are one line with an ellipsis, with the full text in `title`.
  - Separators between rows are a 1px line inset to the text (`linear-gradient` background on `row + row`, hidden on the hovered row and the one after it) — not `box-shadow`, which follows the row's rounded corners and curls up at both ends.
  - Rows use `min-height`, never a fixed `height`, unless every cell is guaranteed one line (e.g. 题库's 58px rows, which auto-fit relies on).
  - Don't give data from the backend (language names, titles, user names) a fixed-px column. Use table mode: `.list-rows.table` + a per-page column class on `.list-rows` (`grid-template-columns` there); `.list-head` / `.list-row` then use `subgrid`, so columns can be `max-content` / `fit-content(…)` and all rows still line up. When hiding a column at a breakpoint, also drop it from the column list, or later cells slide into the empty track.
  - Lists show the short language name (`getLanguageShortText`: 「JavaScript (Node.js 24)」→「JavaScript」); the full name goes in the tooltip and detail views.
  - Components inside the problem page's draggable panes respond to their own width with container queries (`container: name / inline-size` + `@container`), not `@media` — the pane width depends on the resizer and the companion column, not the window.
  - Markdown (`MdViewer`): code blocks and tables scroll inside their own box and long inline text may break; don't add per-use overflow fixes.
- **Page size:** the backend returns at most 20 rows a page, so options never exceed 20 (`utils/pageSize.ts`). Choices are personal display preferences in `localStorage["myoj:page-size:<list>"]`, not in the URL; after a change, `anchorPage` keeps the first row of the old page visible. 提交记录 default 20 (10 / 20), 题目管理 / 用户管理 default 10 (10 / 20), 做题页「我的提交」 fixed 10, 题库 see below.
- **Code colors** (`code.css`): `--code-surface`, `--code-ink`, `--sx-keyword|type|string|number|comment|function|tag|deletion`. Code follows the theme (white in light mode). Monaco can't read CSS variables, so `monacoThemes.ts` repeats the same colors; change both together.
- **Mascot:** 鸭鸭, a duck drawn like the Ollama icon: one stroke width, `currentColor` lines, fill `--mascot-fill` (defaults to `--panel`; set it to the background it sits on), small dot eyes. `CompanionAvatar` takes `mood` (static uses) or `pose` (the pet); body motion only runs with `lively`, so static icons just blink. Parts (head, tuft, wings, feet) rotate around their own boxes (`transform-box: fill-box`); add a pose in `duckPoses.ts`, not in the component.
- **Theme toggle:** `useTheme` sets `data-theme` + `color-scheme` on `<html>`, `arco-theme="dark"` on `<body>`, persists `localStorage["myoj-theme"]`; `CodeEditor` switches the Monaco theme when it changes.
- **ICP 备案号** 渝ICP备2026019190号 (link `http://beian.miit.gov.cn/`) is always shown in AppLayout's footer, on every page including the problem page.

### Vue Scoped CSS Limitation

The `:has()` selector does NOT work across Vue scoped component boundaries, because scoped CSS adds `data-v-xxx` attributes to elements. Use `:deep()` for penetrating component boundaries in scoped CSS.

### Monaco Editor ResizeObserver Loop

Monaco uses ResizeObserver internally; when the editor's container changes size (verdict bar appearing) it can loop. `ProblemView.vue` pins the container:
```css
.editor-body :deep(#code-editor) {
  height: 100% !important;
  min-height: 200px !important;
  width: 100% !important;
  overflow: hidden !important;
  contain: strict !important;
}
```

## Key Architecture Patterns

### Layout

`App.vue` renders nothing until the router's first navigation resolves (login check + the guest redirect), so the rail doesn't flash before the welcome page. Routes with `meta.layout: "bare"` (`/user/*`, `/welcome`) render without `AppLayout`; everything else goes inside it. `AppLayout`'s footer has 「关于」 (→ `/welcome`) next to the ICP number.

`AppLayout` is a grid: 68px icon rail + main area (on screens ≤720px the rail becomes a bottom bar — `AppRail` must keep a single root element so `class="app-rail"` falls through). The main area scrolls, except for routes with `meta.fullHeight` (the problem page), which fill the viewport and scroll inside their panels. The router view is keyed by `fullPath`, except routes with `meta.queryState` (the problem list keeps its filters in the query string and must not remount on every filter change).

### 介绍页 (WelcomeView, /welcome) and the sea

Guests opening `/` with no query are redirected (replace) to `/welcome` by the access guard (`shouldShowWelcome` in `access/welcome.ts`); logged-in users and shared filter links (`/?tag=…`) go to 题库. So links meaning "题库" point to `/questions` (rail item, 回到题库 / 去题库 buttons); the rail logo and AuthShell's brand stay `/` (home). The page: full-window sea, the slogan 「在题海里，慢慢游。」 (serif, see Fonts; half-width punctuation via `halt`), 「潜入题海」 with a bobbing arrow just above the horizon, corners with brand, theme toggle / 登录 / 题库 ↗, 「MyOJ · Online Judge」 + ICP, and the question count (`listQuestionVoByPage` total, works logged out).

**潜入题海** (click the arrow, scroll down, swipe up, or Enter / Space / ↓ / PageDown when focus isn't on a link or button): the text fades and `startDive("/questions")` (`composables/useDive.ts`) hands over to `components/brand/DiveTransition.vue`, mounted in `App.vue` above everything so it survives the page change. The camera slowly goes under the surface (timings in `dive.ts`): a wavy waterline with a bright edge climbs from the bottom of the screen to the top at an even pace (≈200–1400ms); above it the welcome page's sea and sky stay as they are, below it is underwater — a token gradient that is light right under the surface and darker further down, soft light rays (pre-drawn once, swayed), a grain layer like the sea's (`grain.ts`, shared with `SeaScene`) and bubbles (ring + highlight, few big / many small, most popping up in the water, rate scaled by screen area, cut off at the waterline). After the line passes the top the surface glow keeps receding (still sinking), then it navigates (the target route's lazy chunk is requested when the dive starts) and, once there, fades the water and then the bubbles over ~0.6s; clicks go through to the new page during that fade. The sea renderer itself isn't touched. With reduced motion it just navigates.

`components/brand/SeaScene.vue` (+ `seaScene.ts`) draws the sea behind `WelcomeView` and `AuthShell` (login / register, loaded async so the form shows first). Canvas 2D: one point per 2+ CSS px (at most ~1000 across), a moving heightfield marched front-to-back per column, Fresnel sky reflection, fog into the horizon glow, moon + stars + shooting star (dark) or sun glow + birds (light), and the duck as a back-lit silhouette floating in the reflection (DOM hover box with a bubble). Colors only from tokens (dark `--bg`→`--ink`, sky `--fill`; light `--ink`→`--panel`, sky `--line`); text over the sea gets a `--halo` text-shadow of the sky color. 24 fps, paused while the tab is hidden, a single still frame with reduced motion. The horizon is at 62% (`HORIZON`); WelcomeView's slogan sits above it (`bottom: calc(38% + 17vh)`), the moon / sun is kept above the slogan (`avoid` prop).

### 题库 (ProblemsView)

Top row: title + count and 「继续上次」 (latest local draft via `getLatestQuestionDraft`) or 「随机一题」; progress ring + per-difficulty bars from `useMyProgress` (login prompt when logged out). Below: topic tabs (`GET /question/tags`), search (300ms debounce), difficulty segmented control (`difficulty` param), 「只看还没通过的」 (`unsolvedOnly`, logged in only), sort menu (`sortField` createTime / submitNum / acceptedNum, descend), one row per question linking to `/problem/:id`, pagination. All filters live in the query string (`tag`, `level`, `q`, `page`, `todo`, `sort`). Question IDs are snowflake IDs, so rows don't show them.

Each loaded page is recorded with `setProblemListContext` (sessionStorage); the problem page's prev / next and list drawer follow that list and load the adjacent page with the same filters at page edges.

Page size defaults to 自适应 (also 10 / 15 / 20): `.plist.fit` gets its height from the space left on screen (`flex: 1 1 0` + `contain: size`, so the rows can't push it taller), and rows = that height ÷ 58px, clamped to 6–20. It is measured before the first load (reserving the pager's height while the pager isn't shown yet) and again 200ms after a `ResizeObserver` change; only a changed count reloads. At ≤900px it falls back to 15 rows and normal scrolling.

### 做题页 (ProblemView, /problem/:id)

Three floating panels (widths draggable via `PaneResizer` + `useProblemLayout`; the editor always keeps at least 380px): statement (tabs 题目 / 题解 / 我的提交 (count of open details) / 公开提交 ↗; opened submission details are chips in a wrapping strip under the tabs, shown while 我的提交 or a detail is active, with a verdict dot, close × and 全部关闭; list drawer, prev / next), editor (language, draft-saved indicator, format, reset, submit; `VerdictDock` at the bottom), and the companion panel as a third column only while it is open (otherwise the pet floats over the editor). The statement can be **collapsed** (button at the right end of its bar, or drag its resizer well past the minimum width — the snap is previewed while dragging): it becomes `StatementRail`, a 44px panel with the expand button on the 54px bar line, the title written vertically, icons that expand straight to 题目 / 题解 / 我的提交 (open detail count) / 笔记, and prev / next. Clicking any of them, or dragging the resizer right, restores the previous width (the saved ratio isn't touched); double-clicking the resizer resets. The pane stays mounted while collapsed (tabs, scroll, unsaved note keep). Collapsed is remembered per question in `sessionStorage` (`myoj:statement-collapsed:<id>`), so a reload keeps it and a new question opens expanded. Clicking the button animates the columns (not while dragging, not with reduced motion). At ≤1024px (stacked) collapsing leaves just the statement's bar. `?lang=` picks the initial language, then the last used one (`localStorage["myoj:last-language"]`). Logged-out users see 「登录后提交」 and are sent to login for 题解 / 我的提交. The component is recreated per question (route key), so composables start fresh.

### ApiId: Bridging Java Long ↔ Routing

The backend exposes Java `Long` IDs. The generated client declares them as `number`, but JSON serializes them as strings. `src/services/apiId.ts` provides:
- `ApiId = string | number` — the canonical ID type used throughout the app
- `parseRouteApiId(value)` — extracts and validates a route param (accepts string or array, validates numeric format)
- `toGeneratedApiId(id: ApiId): number` — casts for the generated client (which expects `number` even when the wire format is string)

Always use `ApiId` in app code; only cast with `toGeneratedApiId` at the generated service boundary.

### Language Configuration

Programming languages are fetched dynamically from the backend (`getSupportedLanguages()`), not hardcoded. `src/services/questionStarterCode.ts` handles:
- **`getSupportedLanguageOptions()`** — fetches and normalizes language options from the backend (cached via module-level promise deduplication)
- **`normalizeLanguageOptions()`** — validates the backend response, ensures `text` and `value` are present and unique
- **Starter code templates** — fetched per-question, validated against supported languages, normalized into `StarterCodeMap` (language → code)
- Errors are thrown as `StarterCodeServiceError` (includes backend `code` for error display)

### Code Drafts (localStorage)

`src/services/questionDraft.ts` manages per-user+question+language code drafts in `localStorage` (single source of truth — `sessionStorage` is NOT used; legacy sessionStorage entries are ignored):
- **Key format:** `myoj:question-draft:<userId>:<questionId>:<language>` (each part URL-encoded)
- **Storage:** `localStorage` with a **7-day TTL** (`DRAFT_TTL_MS`); expired/corrupted entries return `undefined` from `getQuestionDraft`
- **`sweepExpiredQuestionDrafts()`** — removes all expired/corrupted drafts; called once at startup in `main.ts`
- **`getQuestionDraft` is a pure read** — it never writes/removes; cleanup is the sweep's job
- **`clearQuestionDraftsForUser(userId)`** clears all drafts for a user (called by Vuex's `updateUser` ONLY when the logged-in user id changes — i.e. account switch without logout; `resetUser` on logout/401/session-expiry deliberately does NOT clear drafts so the same user's drafts refill after re-login)
- **`clearQuestionDraftsForQuestion(questionId)`** clears all drafts for a specific question (called after question update/deletion)
- Draft functions silently catch storage errors (unavailable/full) — editing must never break due to draft failures

Save behavior lives in `useProblemEditor` (do not re-implement elsewhere):
- Editing triggers a **300ms debounce** before writing; drafts are written only after the user stops typing
- When the code equals the starter template the draft is deleted (template state = no draft)
- Nothing is written while the template failed to load (so a failed request can't wipe a real draft)
- `dispose()` on unmount saves synchronously as a safety net

### Code Highlighting

- `CodeBlock.vue` — read-only code with highlight.js (java, javascript, typescript, python, cpp, go + aliases `c++`, `golang`, `js`, `ts`); falls back to `highlightAuto`.
- `MdViewer.vue` — ByteMD with `@bytemd/plugin-highlight`, which only adds token classes. Token colors for both come from `styles/code.css` (no highlight.js theme CSS is imported); code blocks use `--code-surface` / `--code-ink` and follow the theme. Its global styles also give lists their indent, markers, nesting and task-list checkboxes, plus `hr` / `img` / links — `base.css` resets every element's padding to 0, so without them list markers hang outside the text.

### Code Editor Formatting

`CodeEditor.vue` exposes `format()` via `defineExpose` and calls the `onFormat` prop callback afterwards (ProblemView turns the format icon into a check for a moment):
- **Shortcut:** Ctrl+Alt+L, registered via `editor.addCommand` — both button and shortcut go through the same `format()`
- **The action comes from `contrib/format/browser/formatActions`, imported in `monaco.ts`.** Monaco is assembled on demand, so an `editor.action.*` that the UI calls only exists if its module is imported there; a missing one fails silently (`getAction` returns null). `format()` shows 「格式化没有加载」 in that case instead of pretending it worked.
- **Supported languages:** Monaco has built-in formatting providers only for `javascript`/`typescript` (the TypeScript worker registers a range formatter once a JS / TS model exists; the editor then turns on `editorHasDocumentFormattingProvider` by itself). The `FORMATTABLE_LANGUAGES` whitelist decides when to try; for other languages a hint "暂不支持 xxx 格式化" fades in/out over the editor (2.2s, `<Transition>`), and `onFormat` is NOT called. `onFormat` is called only after the action ran.
- If you add formatting for other languages, update the whitelist or register a real `DocumentFormattingEditProvider`

### Code Submission & Polling
Polling logic lives in `src/services/` and `useJudge` — do not re-implement inline in views:
1. `questionSubmit.ts` — `requestQuestionSubmit(submitId)` wraps `getQuestionSubmitById` with a 10s per-request timeout + cancellation; `normalizeQuestionSubmit`/`normalizeJudgeInfo` parse the judgeInfo JSON string; `getJudgeResultPresentation` maps submissions to `{ label, message, tone }` — status 2 is only "通过" when the message is exactly `Accepted`
2. `questionSubmitPolling.ts` — `createQuestionSubmitPoller({ request, queueRequest, onUpdate, onQueueUpdate, onTimeout, interval?, timeout? })`, polling every 1s by default; the problem page passes `timeout: null` and lets the queue status end polling
3. `useJudge` — submit, queue position text, rank (同语言超过 x%, one decimal rounded down via `formatBeatPercent`: 99.96 → 99.9%, exactly 100 → 100%; the same in `SubmissionRankRings` and `VerdictDock`) after Accepted, `resume()` for a submission still judging when the page opens; `onUpdate` / `onFinished` hooks update progress, reload my submissions, refresh the acceptance rate and trigger the companion reaction
4. Status enum: 0=等待中, 1=判题中, 2=已判完, 3=判题失败
5. A failed submission's message names the case (「用例: N」 and its input, for wrong answers also expected / actual; long text only its start). When the text was cut (`judgeInfo.caseTruncated`), `FailedCaseDownload` under the message (verdict bar, 我的提交 detail, public submission panel) downloads the whole case as `N.in` / `N.out` (`GET /question_submit/case`); if the case changed after judging it says the download is the current version, and a deleted case shows the backend's message
5. Tests in `questionSubmitPolling.spec.ts` and `questionSubmit.spec.ts` pin this behavior

### Question Answer Visibility
The 题解 tab requires login; any logged-in user gets the answer — the backend's `getQuestionSolution` does not check for an Accepted submission (a product decision, kept on purpose). If it ever refuses, its message is shown as-is. The duck's trace shows the reference answer inside the system prompt under the same rule.

### Judge Cases（出题页的用例和标程）

Backend: cases live in their own table, as raw text — `input` is exactly the program's stdin (one parameter per line, each value JSON, strings quoted), `expectedOutput` is one JSON value. The question's `judgeCase` only holds the parameter definitions and output type (`services/questionJudgeCase.ts`: type options, parameter drafts, `validateJudgeDefinitions`, `buildJudgeCaseConfig`).

- **Editing:** every value is a text box (no per-element inputs). `services/judgeCaseText.ts` checks a value against its type (`checkJudgeValue`: summary like 「整数数组 · 4 个元素」, or the reason — element index, row length, int range, missing quotes; for broken JSON `findJsonError` gives line / column and, for long text, the text around it), `minifyJson` / `composeInput` turn the boxes into one line per parameter, `splitInputLines` back.
- **State:** `useJudgeCases` (created by `AddQuestionView`, passed to `StandardSolutionPanel`, `JudgeCaseTable`, `JudgeCaseDrawer`). `/question/get` returns small cases in full and big ones (over 20 000 chars) as a preview + byte count; `ensureLoaded` fetches the full text (`GET /question/judge-case/get`) when a big case is opened, copied, downloaded, or the parameters change. Each case counts versions of its input and output (and the standard solution has one), so a 「与标程一致」 stays only while nothing changed. Status per case: 与标程一致 / 未校验 / 待生成 / an error (bad value, file had the wrong number of lines, standard solution failed, differs from the standard output). Saving is refused while any case is 待生成 or wrong; the table scrolls to and flashes the first one.
- **Saving:** `buildSaveCases` sends every case in order; unchanged saved cases carry only their id, the rest their text (`judgeCases` in add / edit). The backend checks all of them again and saves nothing if one is wrong. Limits: 200 cases, 8MB per input, 1MB per expected output, 16MB in total (nginx allows 20MB on `/api/`).
- **Standard solution:** `StandardSolutionPanel` (language + Monaco) runs it through `POST /question/judge-case/standard-run` — 生成预期输出 (only empty ones), 全部重新生成 (confirm first), 校验 (compare with the existing outputs) — and polls `/standard-run/get?from=` every 0.6s for new results, marking the case being run. Saved, unchanged cases are sent by id only; unsaved ones carry their text, which can take a few seconds to upload, so a run turns busy the moment it is clicked (`run.starting`, 「提交用例 4.8 MB…」) and repeated clicks are ignored. The same goes for anything else that waits on a request first: downloads, copying a big case, reading uploaded files, and parameter changes that must load big cases (`busy`).
- **Files:** `services/judgeCaseFiles.ts` reads zips with the browser's `DecompressionStream` (stored and deflate) and writes uncompressed zips; `pairCaseFiles` pairs `.in` with `.out` / `.ans` by the single number in the file name and says why other files were skipped. Upload (button or drop on the dashed area) asks whether to append or replace; 全部下载 / 下载这个用例 produce `1.in`, `1.out`, …

### 笔记 (/notes, problem page 「笔记」 tab)

Logged-in only. Backend `/note/*` via `services/note.ts`. A note is free or attached to a question (`questionId`), several per question. `/notes` (`meta.fullHeight` + `queryState`) without `?id=` is a **card wall**: filter chips (全部 / 挂在题上 / 自由笔记 / the top tags from `GET /note/overview`), search (300ms), cards dealt round-robin into 1–4 columns by width (`distributeColumns`, so the newest fill the first row; columns from a `ResizeObserver`), each showing the rendered Markdown `excerpt` the list returns (`noteExcerpt` mirrors it after saves). Clicking a card sets `?id=` and shows the searchable list on the left (same filters; ← back to the wall) with `NoteEditor` on the right; the problem page's 「笔记」 tab (`ProblemNotes`) lists this question's notes, creates attached ones and edits inline (`mode="tab"`). `NoteEditor` loads by `noteId`, flushes before switching or leaving (and warns on `beforeunload`); `useNoteEditor` saves 1s after typing stops, saves again if you typed meanwhile, keeps the text and offers 重试 on errors, and on a 40900 version conflict (another tab, later the duck) stops and asks 「用别处的版本」 / 「用我的覆盖」 (the latter reloads the version and saves yours). ByteMD's fullscreen is only `position: fixed` without a z-index, so `MdEditor` gives `.bytemd-fullscreen` z-index 2500 (above the companion panel, below dialogs) — otherwise the problem page's later panels cover it. `ObsidianExport` (purple `ObsidianIcon`): builds Markdown with YAML properties (title, source link, problem, tags incl. `myoj`, difficulty, dates), copies it, then opens `obsidian://new?file=<folder>/<title>&clipboard=true` (+ `vault`, `overwrite=true` from settings in `localStorage["myoj:obsidian"]`); also 「下载 .md」. One-way only. The list snippet is computed on the backend (`NoteSnippets`) and mirrored by `noteSnippet` after saves.

### 题单和收藏 (/lists, /lists/:id)

Logged-in only. Backend `/question_list/*` (generated `QuestionListControllerService`, wrapped by `services/questionList.ts`). Three kinds: `favorite` (「我的收藏」, one per user, created on first use, can't be renamed or deleted), `custom` (private to the owner) and `official` (admins create and edit, everyone sees). `/lists` is a bento grid: 「我的收藏」 is the big card on the left (progress ring, the next three unsolved favorites from `loadListDetail` — clicking one sets the list context —, 继续做 / 打开), my own lists in two columns on the right with a dashed 「新建题单」 card filling the gap, official lists four per row; `/lists/:id` lists the questions in order with status, and — when `editable` — move up / down / remove, edit and delete. Clicking a question there calls `setListContext` (`problemNavigation.ts`), so the problem page's prev / next and list drawer follow the list (the drawer shows the list name and no pager). Stars: `FavoriteButton` in the 题库 rows (last column, logged in) and next to the problem title (`ProblemStatement`'s `actions` slot, together with `AddToListMenu`, which ticks my own lists — not the favorite — and can create a list). `useFavorites` keeps one shared set, flips the star before the request and puts it back if it fails. The star color is `--favorite`.

### 消息和好友 (/messages, push channel)

Logged-in only. Backend contract: `docs/frontend/chat.md` in the backend repo (rules, events, endpoints). Strangers can each send one text before the other replies; replying opens the chat; friends chat freely.

- **Push channel** (`useRealtime` + `services/realtime.ts`): `App.vue` calls `start()` once a user is logged in and `stop()` on logout; one `EventSource` (`/api/realtime/stream`, cookies) per tab. The browser retries by itself while `CONNECTING`; when the connection is `CLOSED` we retry after 2s, 4s… (max 60s), and right away when the tab comes back or the network returns; `denied` stops it. `onRealtime(name, handler)` subscribes. Pushes are only hints: on `ready` everything that is loaded is fetched again (unread, conversations, the open conversation's newer messages via `afterId`).
- **State** (`useChat`, module-level, `initChat` / `resetChat` from `App.vue`): `/chat/unread` for the rail (`unreadBadge`: count = unread messages + friend requests, a dot when only muted chats or strangers have unread; also `(3) ` in the tab title via `utils/titleBadge.ts`, which re-adds the prefix when a page changes the title), the conversation list, loaded messages per conversation (`threadOf`), drafts (`localStorage["myoj:chat-draft:<user>:<conversation>"]`). Sending is optimistic: a pending message with a `clientId` shows a spinner, turns into the saved one (`mergeMessages` dedupes by `clientId` / `id`), or a red ! (retry, or 删除); refusals (e.g. 「对方回复前只能发一条」) are toasted and the conversation is refetched. `activeId` (the open conversation while the page is visible) doesn't count as unread and is marked read.
- **Page** (`MessagesView`, `meta.fullHeight` + `queryState`; `?c=` conversation, `?u=` open with a user then becomes `c`, `?folder=strangers`, `?panel=friends`): like the notes page — a list panel (40px head 「消息」 + 找人, a search box) and a chat panel whose head row lines up with it; the list's width is draggable like the problem page (`useListWidth`, 240–420px, `localStorage["myoj:messages-layout"]`, double-click resets; no resizer at ≤900px). No tabs: at the top sit 「好友」 (pending request count) and, when there are any, 「陌生人消息」 (conversations in state `request`, a folder with ←). Typing in the search box shows two groups, 好友 and 聊天 (strangers included). `ConversationRow`: avatar with an unread count (dot when muted), name (remark first), pin / mute flags, time (`formatListTime`: 14:20 / 昨天 / 12月3日), preview (`messagePreview`: one line, code as [代码], or the red 「[草稿]」).
- **Friends** (`FriendsPanel`, right side for `?panel=friends`): 新朋友 (only when there are requests; 忽略 / 通过) above 全部好友 (avatar, name, 通过 N 题 · bio; click a row to chat; 发消息 and ⋯ — 改备注, 删除好友, 拉黑 — show on hover / focus), 加好友 opens `FindUserDialog`.
- **Chat** (`ChatPanel`): head with 陌生人 / 已拉黑 / 已注销 tag, 加好友 (已申请), ⋯ menu (置顶, 免打扰, 改备注, 删除好友, 拉黑 / 移出黑名单, 删除会话 — destructive ones confirm), a bar with 忽略 / 通过 when they asked to be friends. `ChatMessages` (`buildTimeline`): a time row first and after 5-minute gaps, runs from one person share one avatar, 「以下是新消息」 before the first unread (fixed when opened), older pages load at the top keeping the scroll, new messages follow you at the bottom or show 「N 条新消息」. Text keeps line breaks; ``` fences render with `CodeBlock`, links open in a new tab. Own messages can be 撤回 within 2 minutes (shown on hover); 「重新编辑」 puts the text back. `ChatComposer`: Enter sends (not while composing with an IME), Shift+Enter breaks the line, grows up to ~8 lines; when `waiting` / `blocked` / `gone` it becomes a dashed bar with the reason (+ 加好友 / 移出黑名单).
- **Sharing** (backend 「分享」 in `docs/frontend/chat.md`; `services/chatCards.ts` pure, `services/share.ts` API): six card types — 题目, 题解, 提交, 笔记, 题单, 战绩. A card message (`type: "card"`) carries a `card` the backend computed for the viewer (`available: false` = 已失效 with the old title); `content` is the caption, shown as a bubble under the card. `ChatCard` draws the frame and picks one body component per type (`BODIES`; a new type = a new component + one line): the question card says where both people are (「小明已通过 · 你还没做」, `questionStatusLine`), the solution card never shows the answer (opening it asks first), submissions show the shared verdict / time / memory / 超过 x%, notes their opening lines, lists my progress, stats the numbers at that moment. Clicking: question → `/problem/:id`, list → `/lists/:id`, note / submission / solution → `CardViewer` beside the chat (with a link to the page). The head's 分享过的 opens `SharedPanel` (`/chat/shared`, filter by type). The composer's + opens `CardPicker` (my questions search, notes, lists, recent submissions, 战绩); a message that is just one link to a problem / list / note of this site is sent as a card with the rest as caption (`findCardLink`), falling back to text if the card can't go. Who may get what mirrors the backend (`cardRefusal`): friends anything; strangers only public cards and only once the chat is open (or as a reply); notes and lists only friends. Entry points open the one global `ShareDialog` (`useShare().openShare({ type, id, title })`, mounted in `App.vue`): recent chats first, then other friends, people who can't get it greyed with the reason, up to 20, an optional line; each person's result is shown, failures stay with their reason. Buttons: problem title row (question) and the 题解 tab, 我的提交 detail and 提交记录's detail (finished submissions), `NoteEditor` and `/lists/:id` (`ShareMenu`: 发给好友, who has it, 收回 — no confirm, sharing again undoes it; official lists get a plain share button), 学习统计 (分享战绩).
- **Shared with me**: a friend's note opens read-only in `NoteEditor` (`readOnly`, title and 只读 chip, rendered with `MdViewer`, author in the meta line) and `/notes` gets a 「好友分享」 filter (only when there are some; loaded in one go, keyword filtered locally). A friend's list is read-only with 「某某 分享」 in the subtitle and 复制 (also on official lists: `copyList`, then opens the copy); `/lists` has a 「好友分享」 row with the author as the badge.
- **People**: `UserCardPopover` around the problem author (`ProblemStatement`, its 主页 opens 出的题), the submitter in 提交记录's detail, the peer's avatars in the chat and the chat head opens `UserCard` (avatar, remark, bio, 通过 N 题; 主页 / 加好友 / 通过申请 / 发消息 → `/messages?u=`); `FindUserDialog` finds by the full account only. 个人中心 has 「消息和主页」: 谁能给我发消息 (所有人 / 只有好友), 主页显示做题记录 (both saved via `/user/update/my`) and the blacklist, plus a 我的主页 link (also in the account menu).
- **Emoji** (backend 「表情」 in `docs/frontend/chat.md`; `services/emoji.ts`, `services/stickers.ts` pure): the composer's 😊 opens `EmojiPicker` above it — ~1,450 system emoji (Emoji 12 and older, no flags, no skin tones; data lazy-loaded from `constants/emojiData.ts`), Chinese search on names and keywords, groups you jump to from the bottom row, 最近使用 (24, per account in localStorage), and an OJ page with 16 stickers. Picking inserts at the caret and keeps the panel open; a sticker is sent right away (`type: "sticker"`, same rules as public cards). A text message of only 1–3 emoji shows big without a bubble (`emojiOnlyCount`); a lone 🎉 / ❤️ / 🎆 plays `ChatEffects` once for the sender and a peer who has the chat open (not when loading history, not with reduced motion).
- **Reactions**: hovering a message shows 😊 (only for friends and open chats, `canReact`) → six quick ones + 「+」 for the whole picker (`FloatingPanel`, fixed to the button). One per person: picking another replaces it, clicking your own chip removes it (`toggleReaction`, optimistic with rollback); chips under the bubble group the same emoji with a count and who; the other side updates from the `reaction` push. Reactions don't count as unread.
- **Reports**: a message's ⋯ (hover) has 复制 / 举报, the chat head's ⋯ and the home page's ⋯ 举报 the person's name / avatar / bio. All open the one `ReportDialog` (reason chips, optional note, 同时拉黑对方). While muted or paused (`/chat/unread` → `restriction`) the composer becomes a bar with the reason. Removed messages read 「一条消息因违规被删除」. Admins get 管理 › 举报处理 with the pending count: a list by status and a detail with the reported content as it was, the chat around it, the person's history, and 处理 (删掉这条消息 or 清空资料, + 不处罚 / 禁止私信 7 天 / 封号) or 驳回, optionally closing the person's other pending reports.
- **Home** (`/u/:id`, `services/userHome.ts`): left the person (avatar, name / remark, 好友 / 管理员 / 你自己, bio, joined, 发消息 / 加好友 / ⋯ with 改备注, 删除好友, 拉黑, 举报; 编辑资料 for yourself) and 按难度 / 擅长 / 语言; right four numbers, the calendar (`SubmitCalendar` with `external` days), and 最近通过 / 出的题 (the question bank filtered by author, my status from `useMyProgress`) / 和我比 (都通过, 他过了你没过, 你过了他没过). When they hid their record only the person, 已通过 and 出的题 remain; yourself sees a note about what others see. Banned accounts show only 账号已封禁.
- **Online status** (backend 「在线状态」 in `docs/frontend/chat.md`; `services/presence.ts` pure, `usePresence` state): friends only, and only when both have 「显示在线状态」 on (个人中心 「消息和主页」; off = you see nobody either). `initPresence` (App.vue, before the push channel starts) subscribes; the list is fetched on `ready` and `friend`, `presence` pushes change one person (`online: null` = can't see them any more; my own id = I flipped the switch in another tab → refetch). Shown as `PresenceDot` (bottom-right of the avatar) in the conversation list and 全部好友, and `PresenceText` (「在线」 with a dot, 「今天来过」 / 「昨天来过」 / 「N 天前来过」) in the chat head, the user card and the home page. People without a status (strangers, hidden, over 30 days) show nothing.
- **nginx**: `/api/realtime/` has its own location (no buffering, no gzip, 1h read timeout; the backend sends a heartbeat every 25s).

### 学习统计 (LearningStatsView, /stats)

Logged-in only. A 12-column **bento grid** where every row is filled: `SubmitCalendar` (`fill` — cells stretch to the width — with a `footer` slot holding active days / this month / busiest day / busiest hours) spans 8 columns and two rows, next to four 2-column tiles with a small chart each (solved ring, 12-week sparkline, verdict segments, this week's seven days); then tags (two columns) | difficulty | languages, then recent solves | first-try + stuck tags. Below 1280px the calendar goes full width and the tiles form one row. Sources: `useMyProgress`, `useSubmitCalendar` (week count from window width: 52 / 40 / 26 / 16) and `GET /question/progress/stats` (`services/learningStats.ts`: tags, languages, recent first solves, first-try count and the latest six, `hourCounts[24]`, `verdicts`, `stuckTags`). `summarizeCalendar`, `sparklinePoints`, `busiestHours`, `verdictSegments` turn them into the tiles. The refresh button forces all three. 个人中心's head links here (next to 我的主页).

### 题目审核 (question review)

Backend contract: `docs/frontend/question-review.md` in the backend repo. Questions published by normal users start as 待审核 and only enter the question bank after an admin approves them; admins' own questions are approved right away. Pending and rejected questions are visible only to their author and admins (others get 40400), and the backend already leaves them out of the bank, tags, progress, stats, public submissions and other people's lists — the frontend does not filter. `services/questionReview.ts` maps `reviewStatus` (0 / 1 / 2, missing = approved) to `pending` / `approved` / `rejected` and wraps `reviewQuestion` / `countPendingReview` (generated client).

- **Create / edit** (`AddQuestionView`): normal users see 「提交审核」 instead of 「发布题目」 and land on 我的题目 afterwards. When editing, an approved question shows 「改题面或用例要重新审核」 next to the save button (changing title, statement, answer, judge config, cases or starter code sends it back to review; tags and the standard solution alone don't), a rejected one shows its reason in a bar under the header (saving resubmits it). After saving, a non-admin refetches `/question/get` to tell 「已保存，等管理员审核」 from 「已保存」.
- **Lists** (`ManageQuestionView`, both 题目管理 and 我的题目): a 全部 / 待审核 / 已通过 / 未通过 filter (`reviewStatus` in the request; `?review=pending` sets it on load), a 状态 column, and a rejected question's reason under its title. Admins get 通过 / 驳回 icon buttons (驳回 asks for a reason in `ConfirmDialog`'s default slot, ≤200 chars; rejecting an approved one takes it off the bank).
- **Rail**: `usePendingReviews` (module-level count) is fetched when an admin is logged in; `RailMenu` items take a `badge` (summed onto the trigger as a red count), so 管理 → 题目管理 shows the number and links to `?review=pending` while there is any. The manage page refreshes it after each review.
- **Problem page**: `ProblemStatement` shows a 待审核 / 未通过 chip (tooltip: who can see it, or the reason) — only authors and admins can open such a question anyway.

### 图片 (uploads in Markdown, 图片管理)

Backend contract: `docs/frontend/images.md` in the backend repo. Images live in Aliyun OSS; the backend returns a site address (`/img/pub/…` anyone can see, `/img/check/…` checked on every read: notes follow the note, a normal user's question images follow the question's review) that goes straight into the Markdown. The backend records which images a saved question / note uses and deletes unused ones 7 days after upload.

- **Uploading** (`services/image.ts`, `components/editor/imageUpload.ts`): `MdEditor` takes `image-usage="note" | "question"` (NoteEditor, AddQuestionView's statement and answer); then paste, drop and the toolbar's 图片 button upload. Each file first gets a `![上传中…](uploading-…)` placeholder at the cursor (own line), uploads one by one and is swapped for `![name](url)`; a failure removes the placeholder and toasts the backend's message; a placeholder the user deleted meanwhile is not brought back. We don't use ByteMD's `uploadImages` (no placeholder, appends after the paragraph). Before upload `prepareImage` re-encodes to WebP (JPEG / PNG fallback), width ≤ 1600, ≤ 16M pixels (`fitImageSize`), which also drops EXIF; GIFs go as they are. Limits come from the backend (40030 messages are shown as is).
- **Showing** (`markdownImages.ts` + `markdownImages.css`, both imported by `MdViewer` and `MdEditor`, so the editor preview gets them too): images are lazy, sent without a referrer, `max-width: 100%`; in dark mode they sit on white (diagrams are often black lines on transparent); a failed image (`error` caught on the root) gets `.img-broken` (dashed box, no white).
- **Sizes, diagrams, galleries, lightbox** (`markdownFigures.ts`, a ByteMD plugin in both `MdViewer` and `MdEditor`, placed before highlight / codeTabs so diagram fences are drawn before they could be merged into code tabs):
  - Size uses Obsidian's syntax `![说明|300](url)` (width) / `|300x200` (both: aspect-ratio + object-fit contain); the `|300` isn't shown. In the editor preview, hovering an image shows a handle at its bottom-right; dragging it writes `|宽` back into the source at the image's offsets (`data-src-start` / `-end` from the hast positions), double-click removes the size; it is a normal CodeMirror edit (Ctrl+Z). Pasted images get `|宽` = pixel width ÷ `devicePixelRatio`, so a screenshot shows at the size it was taken.
  - Diagrams (`markdownDiagrams.ts`): ```tree (LeetCode level order, `root = [...]` and Python `None` work), ```list (`pos = N` draws the cycle, also on the array's line), ```grid (2D array or whitespace rows, `mark = [[r,c],…]` highlights cells); text after the language (```tree 示例 1) is the caption (ByteMD drops fence meta, so a remark step carries it in the code's `title`). Drawn as SVG hast after sanitizing, colors only from classes in `markdownFigures.css` (themes for free); too wide → shrinks to 3/4 then scrolls. A diagram that can't be parsed keeps its code block plus 「画不出来：原因」. The toolbar's 「画图」 menu inserts templates (二叉树 / 链表 / 网格, and 示例组: two adjacent ```tree blocks that form a gallery).
  - Galleries: blocks that touch (next one starts on the following line — no blank line) and are images-only paragraphs or diagrams merge into one `.md-gallery`; mixed is fine, a single one stays as is. No thumbnails: a row under the box (not over the image, like LeetCode) with the caption (alt / fence caption) on the left and ‹ 1 / 3 › on the right (dim at the ends, no wrap); ← → when focused, swipe on touch. `markdownGallery.galleryBox`: width = the widest item's wanted width (its `|宽` or natural width) capped by the column and at least 200 (so the row under it fits), height = the tallest after fitting, capped at 60% of the window; each item is centered and sized to fit, so switching never resizes the box (recomputed only when images load or the column width changes). Gallery images load eagerly. The editor's 「图组」 button uploads the chosen images on adjacent lines.
  - Lightbox (`markdownLightbox.ts`, plain DOM on `body`): click an image or a drawn diagram (not inside a link, not broken, not in the editor preview, not when `MdViewer`'s `zoom` is false — the notes card wall) → fits 92% × 82% of the window (images up to 2×, diagrams up to 3×), ← → inside a gallery, Esc / click / × closes, page scroll locked meanwhile, focus returns.
- **External images** (`findExternalImages`): AddQuestionView shows 「N 张外链图片，可能失效」 under the editors (URLs in the tooltip, saving isn't blocked); ManageQuestionView (admins, all questions) shows 「N 张外链图片」 under the title. Code blocks don't count.
- **Image space**: NotesView's wall header shows 「图片空间 35MB / 200MB」 once something is used (warning color from 80%); admins have no quota.
- **Avatars** (`AvatarPicker`, `AvatarCropDialog`, `services/avatarCrop.ts`, `constants/userAvatars.ts`): `userAvatar` is a preset key (`avatar_<style>_<nn>`, drawn by DiceBear in the browser) or the user's own upload `/img/pub/avatar/…` (`isUploadedAvatar`); anything else shows the default. The picker's first tab 自定义 holds the uploaded one (kept there after switching to a preset, so it can be picked again) and, with `uploadable` (个人中心 only, not the admin user dialog), a + tile: pick any image the browser can decode → crop dialog (square frame with a round mask, drag / wheel / slider / arrow keys, zoom 1–4×) → drawn to 256×256 WebP (PNG fallback, halving steps for big pictures) → `uploadAvatar` → selected; it takes effect on 保存资料 like a preset. `UserAvatar` falls back to the default when an uploaded avatar fails to load (e.g. deleted by an admin).
- **图片管理** (`/manage/image`, rail 管理 menu): usage tiles (全部 / 在用 / 待清理 / 保留中), cleanup (the next scheduled run next to 立即清理 — confirm with the pending count, then polls every 2s while running —; the last 30 runs, 10 a page: time, 定时 / 手动 · who, result, 删除, 释放; `describeCleanupRun` folds the system's reason — couldn't delete, 500-per-run cap, restart — into the result: 未删完 / 部分失败 / 失败 / 中断 with the reason in the tooltip, there's no 备注 column), 默认限额 for normal users (MB / 张 in the form, bytes on the wire via `limitsToForm` / `formToLimits`, 0 = uploads off), 删除图片 by address (confirm), and 单独限额: people with their own limits (empty items follow the default and show 「默认」, plus how much space they use), 添加 / 修改 in `components/image/UserLimitDialog.vue` (find a user by account or name — admins aren't listed, they have no limits —; the four boxes are `UiNumberInput optional`, empty = default, placeholder shows the default), 恢复默认 (confirm). Backend: `/image/admin/limit/*`.
- **nginx**: `/img/` only accepts addresses in the backend's file-name format (else 404) and fetches them from OSS over the VPC (`http://myoj-img.oss-cn-beijing-internal.aliyuncs.com`, resolved per request via Docker DNS, query strings dropped, OSS's forced-download headers hidden); `/img/check/` first asks `/api/image/auth` (`auth_request`, cookies forwarded) and answers 404 when not allowed. Public images cache for a day, checked ones `private` for 5 minutes.

### Question Progress Tracking

`useMyProgress` fetches `GET /question/progress/my` once per user: totals and solved counts per difficulty plus `statuses` (questionId → `passed` / `failed` / `judging`). State is module-level, so the list page, the list drawer and the problem page share it; the problem page calls `markStatus` as judging progresses instead of refetching. `services/questionProgress.ts` only keeps `getQuestionProgressState(submission)` and `formatAcceptanceRate`. Difficulty is read from tags in either spelling (`easy` / `简单`), see `utils/difficulty.ts` (mirrors the backend's `QuestionDifficultyEnum`).

### Arco Message

Only Arco's `message` is used: components import `@arco-design/web-vue/es/message`, and `main.ts` imports its CSS (`es/message/style/css.js`). No Arco components are registered.

### ResizeObserver Error Suppression

`main.ts` adds a global `window.addEventListener("error", ...)` to suppress benign "ResizeObserver loop completed with undelivered notifications" and "ResizeObserver loop limit exceeded" errors from Monaco Editor. These are harmless and noisy — they are stopped from propagating via `e.stopPropagation()`.

### API Client
- `openapi-typescript-codegen` generates static service classes (e.g., `QuestionControllerService.listQuestionByPageUsingPost`)
- All methods are static, return `{ code, data, message }` — check `res.code === 0` for success
- Do NOT edit generated files

### AI Companion（AI 陪练）

Backend contract: `docs/frontend/ai-companion.md` in the backend repo. `generated/` also contains `CompanionControllerService`, but the app calls these endpoints through `src/services/companion.ts` (axios) and `companionStream.ts` (fetch) — chat / solution are SSE streams the generated client can't consume.

- **State:** `useCompanion()` owns everything for the current question; ProblemView wraps it in `reactive()` and passes it to `CompanionPanel` as the `companion` prop (children call its methods instead of mutating it). Switching question or logging out resets it and aborts an in-flight stream.
- **Streaming:** chat / solution are `POST` + `text/event-stream`, so `EventSource` can't be used. Errors before the stream starts come back as plain JSON (check `Content-Type`); errors mid-stream arrive as an `error` event. Events: `thinking`, `delta`, `edits`, `notes`, `done`, `error`. The message list stays pinned to the bottom with a `ResizeObserver` on `.message-stack` (a finished reply re-renders its Markdown and only then gets taller), unless the user scrolled up.
- **Reactions:** when polling reaches a terminal status, ProblemView calls `companion.onJudged()`: an instant mood plays first, then `POST /companion/react` replaces it with the model-chosen mood and a bubble (idempotent per submission).
- **Conversations:** one question can have several conversations (each with its own memory and context usage); the session carries the current `conversationId`, and chat / hint / solution / compact send it. 「新对话」 is disabled while the current one is still empty; the header dropdown switches back to an earlier one. The hint level belongs to the question, not the conversation.
- **Hint level:** one concept for users — how much the companion may reveal and do to the code: 不插手 / 搭把手 (default) / 手把手, plus 看答案. `hintSteps` is a single list (index = level, the last one is 看答案) of track-neutral `title`, `description` (会说到哪) and `codeScope` (能帮你改代码到哪); whether the user lacks an idea or has a bug is the model's call and is never shown. The composer toolbar has `HintLevelPicker` (the adjustable levels via `PUT /level`, each with its two short lines; 「看答案」 at the bottom, confirmed first) and 「提示」, which asks one hint at the current level without changing it. `direct` mode shows 「不设限」. Nothing hard-codes level numbers: `useCompanion.solutionLevel` is the last step.
- **Model and thinking:** one `ComposerPicker` chip in the composer toolbar, 「Flash·低」 (model short name · thinking effort), whose popover has two groups, 模型 and 思考强度; both save through `PUT /ai/setting`. Models (`changeModel`; options and the current one from `GET /ai/setting`, loaded with the session) are shown by `toModelChoice` (「DeepSeek Flash（快、便宜）」 → name 「DeepSeek Flash」, note 「快、便宜」, chip 「Flash」); a model change updates the context ring's limit to the new window. With only one model, or when the setting can't be loaded, the chip has only the thinking group and reads 「思考·低」. Thinking effort: 不思考 / 低 (default) / 高 / 最高 = DeepSeek `reasoning_effort` none / low / high / max (`changeThinking`; the session carries `thinkingEffort`). The popover shifts sideways to stay inside the panel. The toolbar wraps: 「提示」 and send sit together on the right and move to a second line when the panel is too narrow; the context ring shows no percentage (it is in the tooltip) to save room. Chat, hints and 压缩上下文 think at that effort; reactions never think, 看答案 always does. Every reply shows its thinking above the answer — open by default, collapsible, 「思考中…」 while streaming and 「思考了 N 秒」 when timed in this visit (`thinkingMs`, measured from the first thinking chunk to the first answer chunk) — from the stream or the message's stored `thinking`. Whether it is collapsed lives in `useCompanion` (`isThinkingCollapsed` / `toggleThinking`), not in the message component: collapsing the streaming reply carries over to the saved message, and collapsed ids are kept in `localStorage["myoj:companion-thinking-collapsed"]` (last 300, `services/thinkingFold.ts`) so they stay collapsed after reloads.
- **Level suggestions:** when the user asks for more than the level allows (the duck calls `suggestLevel`, an edit is refused, or a hint used up its level), the `done` event / hint result carries `levelSuggestion {level, title, reason}`. `useCompanion` keeps it per message (only for this page visit, `levelSuggestions` hides ones at or below the current level) and the reply shows 「{reason}要到「{title}」」 with a button: `followLevelSuggestion` switches the level and resends the user's message (or asks another hint); a 看答案 suggestion returns `"solution"` and the panel opens the confirm dialog.
- **Ask about a selection:** `CodeEditor` emits `selection-change` (lines, text, position); ProblemView renders `SelectionAskBox` next to the selection. Its input (or Ctrl+I) sends a chat message with `quote: {startLine, endLine, code}`, opens the panel and clears the selection; quoted code shows above the user's message.
- **Pet:** drag to move (under 4px of movement counts as a click), drag the corner handle to resize (40–120px, double-click resets). It is teleported to `body` and positioned `fixed`; until moved it sits on the anchor span at the editor's top-right.
- **One duck:** ProblemView creates a single `usePetBehavior` and passes it to `CompanionPet` (`behavior` prop) and `CompanionPanel` (`duck` prop). While the panel is open the floating pet is hidden and the duck in the panel header (40px, `lively`) shows the same poses — thinking, typing out a reply, waiting for a verdict, reactions. Opening / closing the panel flies the duck between the two spots (`useDuckFlight` + `DuckFlight.vue`, 520ms arc; both ends are hidden while it flies, `land()` plays on arrival; skipped with reduced motion). `CompanionPanel.duckRect()` subtracts the panel's slide-in offset so the duck lands where it will end up.
- **Pet behavior** (`usePetBehavior`, tested in `usePetBehavior.spec.ts`): priority drag > short reactions (land, dizzy, wave, startled) > sleep > activity (`talking` while a reply streams, `judging` while a submission is pending) > companion mood (6s; `thinking` until changed) > watching you type (2s after the last key) > random idle action > idle. Pressing only shows the lifted pose after 180ms, so a click never flashes it. Fast shaking (>0.6s) makes it dizzy, a slow drag (>1.5s) makes it fly, release plays a squash landing. After 60s without mouse or keyboard it yawns, dozes and sleeps; moving the mouse 40px wakes it startled. Hover waves (at most every 6s). While dragged, `CompanionPet` swings it like a pendulum from the horizontal drag speed.
- **Code edits:** each proposal shows as a `CodeEditCard` under the reply: which line (「第 27 行」 / 「2 处修改」 / 「整体替换」), +/− counts and every edit's reason, expandable into `DiffLines` (line diffs computed by the backend, `services/lineDiff.ts`), 拒绝 / 接受 while pending and the outcome afterwards. A new proposal opens Monaco's diff editor right away (`CodeEditor` `previewCode` prop) with `CodeEditPreviewBar` on top (title, counts, reasons, one orange line when something won't apply cleanly, 拒绝 / 接受); the card's compare button reopens it. Applying uses `replaceAll()` → `executeEdits`, so Ctrl+Z undoes it. If the code changed since the request, `resolveProposal` re-applies each edit by unique `oldText`; a rewrite then warns 「会覆盖你后来的改动」. 接受 on the card applies directly unless something would be skipped or overwritten — then it opens the comparison first. Decisions are kept on the message (`codeEdits.status`) and sent to `POST /companion/code-edit/decide` (generated client, fire-and-forget); `codeEditStatuses` (useCompanion, recomputed from the editor code via the `currentCode` option) gives each card pending / accepted / rejected / stale — old messages without a status count as accepted when the code already equals `resultCode`. A rejected one can still be accepted from the comparison.
- **Notes:** in chat the duck can list / search / read the user's notes and propose new notes or edits (backend `NoteTools`). Proposals arrive as the `notes` event and stay on the message as `noteEdits` (raw generated `NoteProposal`s; `services/companionNotes.ts` normalizes them and keeps the indexes, because apply is by index). Each shows as a violet `NoteEditCard` under the reply (title, +/− counts, reason, expandable diff, 看全文 / 拒绝 / 接受). 接受 on the card asks the backend for a preview against the note as it is now (`ready` / `rebased` / `partial` / `overwrite` / `stale` / `missing` / `applied`): ready and rebased are applied right away, stale and missing show on the card, the rest open `NoteProposalDialog` to confirm. The dialog shows what changed / the full text and applies through the generated `CompanionControllerService` (`previewNoteEdit` / `applyNoteEdit`); 拒绝 calls `rejectNoteEdit` (a rejected card keeps 看全文, and the dialog can still accept it). Then `replaceNoteProposal` updates the card and `notifyNoteChanged` refreshes the problem page's 笔记 tab and an open `NoteEditor` (only when it has no unsaved edits — otherwise the save hits the version conflict). 「存进笔记」 under chat / hint / solution replies saves the reply as is; the history menu's 「把当前对话整理成笔记」 just sends `SUMMARIZE_TO_NOTE`.
- **Conversations, deleting:** each row in the history menu has a trash button (shown on hover); after a confirm, `deleteConversation` calls `POST /companion/conversation/delete` (generated client). It is a physical delete — messages, memory and trace go too. Deleting the current one applies the session the backend returns (the latest other conversation, or a fresh one).
- **Trace (轨迹):** the panel has 「对话 / 轨迹」 tabs under the header. 轨迹 opens `CompanionTrace`, which covers the three problem-page panels (absolute inside `.ide`; fixed full-window at ≤1024px, above the bottom-sheet panel), Esc or 「对话」 closes it. Data: `GET /companion/trace` (generated client) via `services/companionTrace.ts` — every turn (chat / hint / solution / reaction / compaction) with its user text, the context sections sent to the model, and steps (model calls with tokens incl. cache hits, tool calls with arguments and results, each with start time and duration). `buildTraceRows` flattens it into rows (系统 / 用户 / 上下文 / 模型 / 工具 / 助手 / 出错) with toggles for context and model calls plus search; `layoutTimeline` draws each turn at real speed and squeezes the idle time between turns. The right pane shows the selected row; the 系统 row has 系统提示词 / 工具 tabs. 工具 lists one row per tool (arrow, wrench icon, name, one-line description); an open tool turns gray as a whole and shows the full description and its parameters as the JSON Schema the model gets (`toolSchema`, rebuilt from the parameter list), drawn by `ui/JsonTree.vue` — the outer object open, nested ones collapsed to a one-line preview like the browser console. It reloads when the duck finishes a turn. Old conversations without records come back `fromMemory` (no times).
- **Error codes:** 40020/40021 open the settings dialog; 42900 = another AI request in flight; see `describeCompanionError`.
- **nginx:** `/api/companion/` has its own location with `proxy_buffering off` and a 300s read timeout — without it SSE replies arrive all at once.

### 账号 (register, login, 找回密码, 绑定邮箱)

Backend contract: `docs/frontend/account.md` in the backend repo. `services/account.ts` wraps the generated `AccountControllerService` and holds the form checks that mirror the backend (account 4–20 letters / digits / `_`, nickname ≤ 20, password 8–64, a 6-digit code).

- **Invisible human check** (proof of work): sending a code and 找回密码 first get a challenge (`GET /user/challenge?purpose=email`) and find a numeric `nonce` so that `SHA-256(challenge + nonce)` starts with `difficulty` zero bits. `services/pow.ts` implements SHA-256 itself (`crypto.subtle` is async per hash — far too slow for ~2^18 tries) and precomputes the challenge's full blocks (midstate), so each try hashes one or two blocks; `powRunner.solveInBackground` runs it in `pow.worker.ts` (a `?worker` import), falling back to the main thread. ~0.5s on a desktop. Login only needs it when the backend answers 42800 (too many wrong passwords): `login()` then solves a `purpose=login` challenge and retries, the button reads 「验证中」.
- **Pages**: 注册 has two steps: 邮箱, 账号, 密码 → 「下一步」 (human check + send the code) → only the code (`CodeButton`: 「N 秒后重发」 for 60s, started by `start()`; 「返回修改」 goes back with everything kept and doesn't resend for the same email); errors about the account / email / password go back to step 1 (`registerStepOf`). The nickname starts as the account (changed in 个人中心) and no password is typed twice (the eye in `UiInput`); the backend still gets `userName` / `checkPassword`, filled by `services/account.ts`. It lands on 登录 with `?account=`; 登录 has 「忘记密码？」 next to the password label (→ `/user/forgot?account=`); `UserForgotView` takes the account or the email, says where the code went (「验证码已发到 al***@qq.com」), then the code and the new password. `AuthShell` styles `.auth-label` (label + right link), `.auth-row` (input + button, same height) and `.auth-note`.
- **个人中心**: the password panel is 「账号安全」: 邮箱 (bound address, or 「还没绑定」 in `--warning` with a primary 绑定邮箱), 上次登录 (the login before this one, `formatLastLogin`: time · IP) and 修改密码 (旧密码 with 「忘记密码？」 → `/user/forgot?account=`, which logs this session out too once reset; 新密码 once). `EmailBindDialog` (in `ConfirmDialog`'s slot): new email, code sent to it, current password.
- **用户管理**: columns 邮箱 (or 未绑定) and 最近登录 (IP in the tooltip; register IP on 注册), a 🔑 重置密码 row action (confirm → `TempPasswordDialog` with the 10-character password and 复制), and 新增用户 now shows the generated password the same way (no more fixed default password).
- A password change elsewhere ends other sessions: they get 40100 on the next request and fall back to logged out as usual.

### Route Access Control

`src/access/accessEnum.ts` defines four roles: `NOT_LOGIN`, `USER`, `ADMIN`, `BAN`. The router guard (`src/access/index.ts`) runs `beforeEach`:
1. If `store.state.user.initialized` is false, dispatches `user/getLoginUser` (auto-login)
2. Sends guests opening `/` (no query) to `/welcome` (`shouldShowWelcome`)
3. Checks `to.meta.access` against the user's role
4. Redirects unauthenticated users to `/user/login?redirect=...`
5. Redirects unauthorized users to `/noAuth`
6. `BAN` role users are blocked like `NOT_LOGIN`

### Route Lazy Loading

All page-level routes in `src/router/routes.ts` are dynamic imports, so each page is its own chunk (Rollup names chunks after the file, e.g. `js/ProblemView.<hash>.js`):

```typescript
const ProblemView = () => import("@/views/problem/ProblemView.vue");
```

## Build & Deployment

### Build Optimization
- `vite.config.mts` has a small plugin that writes `.gz` next to every JS/CSS/HTML/SVG file over 8KB (kept only when it saves at least 20%), for nginx's `gzip_static`
- Output names are `js/[name].[hash].js` and `assets/[name].[hash][ext]` with an 8-character hex hash (`hashCharacters: "hex"`, also for workers) — this is what nginx's immutable-cache rule `\.[0-9a-f]{8}\.` matches, so keep them in sync
- `monaco.ts` imports `editor.api` plus only the `coreCommands`, `find`, `suggest`, `snippet`, `parameterHints` and `hover` features and the 6 languages; JavaScript / TypeScript use Monaco's TypeScript worker, everything else the editor worker (`?worker` imports). Importing `monaco-editor` directly would pull in every language and feature
- Completions: JavaScript / TypeScript come from the TypeScript service; java / cpp / python / go from `monacoCompletions.ts` (keywords and common library names plus words already in the code). It is registered on `"*"` because Monaco asks providers in priority groups and stops at the first group with results — a language-specific provider would hide the word-based ones — and Monaco's own word-based suggestions are off (`wordBasedSuggestions: false`) so words don't show twice. The suggest / hover widgets get the theme colors from `monacoThemes.ts` (`widgetColors`) and the panel look (border, radius, shadow, gray icons, inset selected row) from `styles/monaco.css`
- Monaco Editor is lazy-loaded via `defineAsyncComponent` in ProblemView; MdViewer and CodeBlock are lazy-loaded too

### Docker & Nginx Configuration

This repo only ships `deploy/oj-frontend/`. The compose file that runs MySQL, the backend and this nginx lives in the backend repository (its `deploy/docker-compose.yml`, secrets in the server's `.env`). Do not add a compose file or any credentials to this repo.

- `deploy/oj-frontend/nginx.conf` — nginx config with `gzip_static on`, immutable cache headers for hashed assets, `/api/` proxy to backend (`my-oj-backend:8101` upstream, request bodies up to 20MB for judge cases), `/api/actuator/` blocked from outside, `/img/` served from OSS (see 图片 above), and SPA `try_files` fallback. Its `root` is `/usr/share/nginx/www/current`
- `deploy/oj-frontend/dist/` — production build output (`vite.config.mts` `build.outDir`, gitignored)
- On the server the `my-oj-frontend` container mounts `oj-frontend/www/` (not a single release): each release lives in `www/releases/<time>-<commit>/` and `www/current` is a symlink to the live one, so switching releases needs no nginx restart. Certificates and `acme-challenge/` stay on the server only

### CI / CD (`.github/workflows/`)

- `ci.yml` runs on every push and PR: `npm ci`, lint, `prettier --check`, unit tests, `npm run build`
- `deploy.yml` runs on pushes to master (or manually with a commit to redeploy): builds, then — after approval in the GitHub `production` environment — streams `dist/` + `nginx.conf` over SSH to the server's `deploy.sh frontend <commit>` (script lives in the backend repo, `deploy/server/deploy.sh`). It tests the new nginx.conf with `nginx -t`, keeps the previous release's own `js/` and `assets/` files in the new release (tabs still open on the old version can lazy-load their chunks), switches `current` atomically and rolls back if the check fails. The last 5 releases are kept
- The repo is public, so Actions logs are public: never print secrets or server details in workflow steps
