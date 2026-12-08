import { insertUploads, pickImageFiles } from "@/components/editor/imageUpload";
import { decorateImages } from "@/components/editor/markdownImages";

/** 只有一段文字的假编辑器，行为和 CodeMirror 一致到够用 */
const fakeEditor = (initial = "", cursorIndex = initial.length) => {
  let text = initial;
  let cursor = cursorIndex;
  const toPos = (index: number) => {
    const before = text.slice(0, index).split("\n");
    return { line: before.length - 1, ch: before[before.length - 1].length };
  };
  const toIndex = (pos: { line: number; ch: number }) => {
    const lines = text.split("\n");
    let index = 0;
    for (let i = 0; i < pos.line && i < lines.length; i += 1) {
      index += lines[i].length + 1;
    }
    return Math.min(text.length, index + pos.ch);
  };
  return {
    get text() {
      return text;
    },
    getCursor: () => toPos(cursor),
    getLine: (line: number) => text.split("\n")[line] ?? "",
    getValue: () => text,
    replaceSelection(value: string) {
      text = text.slice(0, cursor) + value + text.slice(cursor);
      cursor += value.length;
    },
    replaceRange(
      value: string,
      from: { line: number; ch: number },
      to?: { line: number; ch: number }
    ) {
      const start = toIndex(from);
      const end = to ? toIndex(to) : start;
      text = text.slice(0, start) + value + text.slice(end);
    },
    posFromIndex: toPos,
    setCursor: (pos: { line: number; ch: number }) => (cursor = toIndex(pos)),
    coordsChar: () => toPos(cursor),
    focus: () => undefined,
    on: () => undefined,
    off: () => undefined,
    type(value: string) {
      this.replaceSelection(value);
    },
  };
};

const png = (name: string) => new File(["x"], name, { type: "image/png" });

describe("uploading images in the editor", () => {
  it("puts a placeholder at the cursor and swaps in the image", async () => {
    const editor = fakeEditor("思路：");
    let finish: (url: string) => void = () => undefined;
    const upload = vi.fn(
      () => new Promise<string>((resolve) => (finish = resolve))
    );

    const done = insertUploads(editor, [png("树.png")], {
      upload,
      onError: vi.fn(),
    });
    expect(editor.text).toMatch(
      /^思路：\n\n!\[上传中…\]\(uploading-[\d-]+\)\n$/
    );

    // 上传期间接着写
    editor.type("继续写");
    finish("/img/check/note/2026/12/a.webp");
    await done;

    expect(editor.text).toBe(
      "思路：\n\n![树](/img/check/note/2026/12/a.webp)\n继续写"
    );
  });

  it("removes the placeholder and reports when an upload fails", async () => {
    const editor = fakeEditor("");
    const onError = vi.fn();

    await insertUploads(editor, [png("a.png"), png("b.png")], {
      upload: vi
        .fn()
        .mockRejectedValueOnce(new Error("图片超过 2MB"))
        .mockResolvedValueOnce("/img/b.webp"),
      onError,
    });

    expect(onError).toHaveBeenCalledWith("图片超过 2MB");
    expect(editor.text).toBe("![b](/img/b.webp)\n");
  });

  it("does not bring back an image whose placeholder was deleted", async () => {
    const editor = fakeEditor("");
    let finish: (url: string) => void = () => undefined;
    const done = insertUploads(editor, [png("a.png")], {
      upload: () => new Promise((resolve) => (finish = resolve)),
      onError: vi.fn(),
    });
    editor.replaceRange("", { line: 0, ch: 0 }, { line: 1, ch: 0 });
    finish("/img/a.webp");
    await done;

    expect(editor.text).toBe("");
  });

  it("only takes image files from the clipboard", () => {
    const text = new File(["hi"], "a.txt", { type: "text/plain" });
    expect(pickImageFiles([text, png("a.png")])).toHaveLength(1);
    expect(pickImageFiles(null)).toEqual([]);
  });
});

describe("markdown images", () => {
  it("loads images lazily without sending the page address", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "p",
          children: [
            {
              type: "element",
              tagName: "img",
              properties: { src: "/img/a.webp" },
            },
          ],
        },
      ],
    };

    decorateImages(tree);

    expect(tree.children[0].children[0].properties).toEqual({
      src: "/img/a.webp",
      loading: "lazy",
      decoding: "async",
      referrerPolicy: "no-referrer",
    });
  });
});

describe("图组和截图的宽度", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("「图组」：几张图紧挨着放（不空行），合成一个框", async () => {
    const editor = fakeEditor("");
    const urls = ["/img/check/note/a.webp", "/img/check/note/b.webp"];
    await insertUploads(
      editor,
      [png("一.png"), png("二.png")],
      { upload: vi.fn(async () => urls.shift() as string), onError: vi.fn() },
      { group: true }
    );
    expect(editor.text).toBe(
      "![一](/img/check/note/a.webp)\n![二](/img/check/note/b.webp)\n"
    );
  });

  it("粘贴截图：按屏幕缩放写上显示宽度；不缩放、读不出尺寸时不写", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 1500, height: 900, close }))
    );
    const editor = fakeEditor("");
    await insertUploads(
      editor,
      [png("截图.png")],
      { upload: async () => "/img/check/note/a.webp", onError: vi.fn() },
      { scale: 1.5 }
    );
    expect(editor.text).toBe("![截图|1000](/img/check/note/a.webp)\n");
    expect(close).toHaveBeenCalled();

    const plain = fakeEditor("");
    await insertUploads(
      plain,
      [png("截图.png")],
      { upload: async () => "/img/check/note/b.webp", onError: vi.fn() },
      { scale: 1 }
    );
    expect(plain.text).toBe("![截图](/img/check/note/b.webp)\n");
  });
});
