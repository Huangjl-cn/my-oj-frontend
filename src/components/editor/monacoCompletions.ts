import type * as Monaco from "monaco-editor";

/**
 * Java、C++、Python、Go 的补全：关键字、常用类型和函数（包括判题读写库的链表、二叉树），加上文档里出现过的词。
 * JavaScript / TypeScript 由 TypeScript 语言服务补全，不走这里；判题读写库 require("oj") 的类型见 ojTypes.ts。
 *
 * Monaco 自带的「文档里的词」关掉了（CodeEditor 的 wordBasedSuggestions），在这里一起给，
 * 免得同一个词出现两次。
 */

const words = (text: string) => text.trim().split(/\s+/);

export const KEYWORDS: Record<string, string[]> = {
  java: words(`
    abstract boolean break byte case catch char class continue default do
    double else enum extends final finally float for if implements import
    instanceof int interface long new null package private protected public
    return short static super switch this throw throws true false try var void
    while String Integer Long Character Math System List ArrayList LinkedList
    Map HashMap TreeMap Set HashSet TreeSet Deque ArrayDeque Queue
    PriorityQueue Arrays Collections StringBuilder
    ListNode TreeNode val next left right Json gson
  `),
  cpp: words(`
    auto bool break case catch char class const constexpr continue default
    delete do double else enum false float for if include inline int long
    namespace new nullptr private protected public return short signed sizeof
    static struct switch template this throw true try typedef typename
    unsigned using void while std string vector map unordered_map set
    unordered_set pair queue priority_queue stack deque sort min max swap
    reverse push_back size begin end
    ListNode TreeNode val next left right oj read write
  `),
  python: words(`
    False None True and as assert break class continue def del elif else
    except finally for from global if import in is lambda nonlocal not or pass
    raise return try while with yield self int str float bool list dict set
    tuple len range enumerate zip sorted reversed min max sum abs print append
    collections deque defaultdict Counter heapq bisect List Optional
    ListNode TreeNode val next left right from_list to_list
  `),
  go: words(`
    break case chan const continue default defer else fallthrough for func go
    goto if import interface map package range return select struct switch
    type var nil true false int int64 int32 uint byte rune string bool float64
    error append len cap make copy delete panic sort strings strconv math fmt
    ListNode TreeNode Val Next Left Right oj UnmarshalList MarshalList
    UnmarshalTree MarshalTree
  `),
};

/** 文档里的词最多取这么多个，代码很长时不至于卡 */
const MAX_DOCUMENT_WORDS = 2000;

const WORD = /[A-Za-z_][A-Za-z0-9_]*/g;

/**
 * 补全候选：关键字在前，再是文档里出现过的词（去掉重复的、太短的，以及正在输入的这个词本身）
 *
 * @param current 光标所在的整个词；只在文档里出现一次时就是正在输入的它，不算
 */
export const completionWords = (
  language: string,
  text: string,
  current: string
) => {
  const keywords = KEYWORDS[language];
  if (!keywords) return null;
  const counts = new Map<string, number>();
  for (const match of text.matchAll(WORD)) {
    const word = match[0];
    counts.set(word, (counts.get(word) ?? 0) + 1);
    if (counts.size >= MAX_DOCUMENT_WORDS) break;
  }
  const keywordSet = new Set(keywords);
  const documentWords = [...counts.keys()].filter(
    (word) =>
      word.length > 1 &&
      !keywordSet.has(word) &&
      !(word === current && counts.get(word) === 1)
  );
  return { keywords, documentWords };
};

let registered = false;

export const registerKeywordCompletions = (monaco: typeof Monaco) => {
  if (registered) return;
  registered = true;
  monaco.languages.registerCompletionItemProvider("*", {
    provideCompletionItems: (model, position) => {
      const current = model.getWordAtPosition(position)?.word ?? "";
      const result = completionWords(
        model.getLanguageId(),
        model.getValue(),
        current
      );
      if (!result) return { suggestions: [] };
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const { Keyword, Text } = monaco.languages.CompletionItemKind;
      return {
        suggestions: [
          ...result.keywords.map((label) => ({
            label,
            kind: Keyword,
            insertText: label,
            range,
          })),
          ...result.documentWords.map((label) => ({
            label,
            kind: Text,
            insertText: label,
            range,
          })),
        ],
      };
    },
  });
};
