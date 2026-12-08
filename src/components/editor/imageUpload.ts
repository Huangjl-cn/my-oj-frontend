import type { BytemdPlugin } from "bytemd";

import { insertBlock } from "@/components/editor/markdownFigures";
import { altFromFileName } from "@/services/image";

/**
 * 编辑器里传图片：粘贴、拖进来、点工具栏的图片按钮都行。
 * 先在光标处插一个「上传中」的占位，传完换成 ![说明](站内地址)；失败就去掉占位并提示，正在写的内容不受影响。
 * 不用 ByteMD 自带的 uploadImages：它没有占位，传完才把图片加在当前段落后面。
 * - 「图组」按钮：选的几张图紧挨着放（不空行），显示成一个左右切换的框（markdownFigures）；
 * - 粘贴截图：屏幕缩放 150% 时截图的像素是显示大小的 1.5 倍，按缩放比例写上宽度（`|宽`），截图多大就显示多大
 */

/** 只用到 CodeMirror 的这几样 */
interface CodeMirrorLike {
  getCursor(): { line: number; ch: number };
  getLine(line: number): string;
  getValue(): string;
  replaceSelection(text: string): void;
  replaceRange(
    text: string,
    from: { line: number; ch: number },
    to?: { line: number; ch: number }
  ): void;
  posFromIndex(index: number): { line: number; ch: number };
  setCursor(pos: { line: number; ch: number }): void;
  coordsChar(
    coords: { left: number; top: number },
    mode?: "window" | "page" | "local"
  ): { line: number; ch: number };
  focus(): void;
  on(event: string, handler: (...args: never[]) => void): void;
  off(event: string, handler: (...args: never[]) => void): void;
}

export interface ImageUploadOptions {
  /** 上传一张图，返回站内地址；失败时抛出的错误信息会提示给用户 */
  upload: (file: File) => Promise<string>;
  onError: (message: string) => void;
}

const IMAGE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 48 48"><rect width="36" height="32" x="6" y="8" stroke="currentColor" stroke-linejoin="round" stroke-width="4" rx="3"/><circle cx="17" cy="19" r="3" stroke="currentColor" stroke-width="4"/><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="m6 34 10-8 8 6 8-10 10 10"/></svg>';

const GROUP_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><rect x="7" y="3" width="14" height="12" rx="2"/><path d="M17 19H5a2 2 0 0 1-2-2V7"/><path d="m7 12 4-3 3 2 3-3 4 4"/></svg>';

let placeholderCount = 0;

/** 文件里的图片（粘贴的内容里可能同时有文字和图片，只取图片） */
export const pickImageFiles = (files?: FileList | File[] | null): File[] =>
  Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));

/** 占位文字：每张图一个，能在全文里唯一找到 */
export const placeholderFor = (): string => {
  placeholderCount += 1;
  return `![上传中…](uploading-${Date.now()}-${placeholderCount})`;
};

export interface InsertOptions {
  /** 几张图紧挨着放（合成图组）；默认每张之间空一行，各自单独显示 */
  group?: boolean;
  /** 屏幕缩放比例（粘贴截图时传 devicePixelRatio）：大于 1 时按它写上显示宽度 */
  scale?: number;
}

/** 截图的显示宽度：像素宽 ÷ 屏幕缩放；读不出来、不用缩放时返回 null */
export const displayWidth = async (
  file: File,
  scale: number | undefined
): Promise<number | null> => {
  if (!scale || scale <= 1 || typeof createImageBitmap !== "function") {
    return null;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const width = Math.round(bitmap.width / scale);
    bitmap.close();
    return width > 0 ? width : null;
  } catch {
    return null;
  }
};

/**
 * 在光标处插入占位（单独成段），逐张上传，传完替换。用户在上传期间接着写也没关系：
 * 按占位文字找位置；占位被删掉了就不再插入
 */
export const insertUploads = async (
  editor: CodeMirrorLike,
  files: File[],
  options: ImageUploadOptions,
  insert: InsertOptions = {}
): Promise<void> => {
  if (!files.length) return;
  const placeholders = files.map(() => placeholderFor());
  insertBlock(editor, placeholders.join(insert.group ? "\n" : "\n\n"));

  for (let i = 0; i < files.length; i += 1) {
    const placeholder = placeholders[i];
    let replacement = "";
    try {
      const [url, width] = await Promise.all([
        options.upload(files[i]),
        displayWidth(files[i], insert.scale),
      ]);
      const size = width ? `|${width}` : "";
      replacement = `![${altFromFileName(files[i].name)}${size}](${url})`;
    } catch (error) {
      options.onError(error instanceof Error ? error.message : "上传失败");
    }
    replacePlaceholder(editor, placeholder, replacement);
  }
};

const replacePlaceholder = (
  editor: CodeMirrorLike,
  placeholder: string,
  replacement: string
) => {
  const index = editor.getValue().indexOf(placeholder);
  if (index < 0) return;
  const from = editor.posFromIndex(index);
  let to = editor.posFromIndex(index + placeholder.length);
  // 失败时连同占位后面的换行（和隔开下一张的空行）一起去掉，不留空行
  if (!replacement && editor.getLine(to.line).length === to.ch) {
    to = { line: to.line + 1, ch: 0 };
    if (editor.getLine(to.line) === "") to = { line: to.line + 1, ch: 0 };
  }
  editor.replaceRange(replacement, from, to);
};

const selectImageFiles = (): Promise<File[]> =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/gif,image/webp";
    input.multiple = true;
    input.addEventListener("change", () =>
      resolve(pickImageFiles(input.files))
    );
    input.click();
  });

/** ByteMD 插件：工具栏多「图片」「图组」两个按钮，编辑区接住粘贴和拖进来的图片 */
export default function imageUpload(options: ImageUploadOptions): BytemdPlugin {
  return {
    actions: [
      {
        title: "图片",
        icon: IMAGE_ICON,
        handler: {
          type: "action",
          async click(ctx) {
            const files = await selectImageFiles();
            await insertUploads(
              ctx.editor as unknown as CodeMirrorLike,
              files,
              options
            );
          },
        },
      },
      {
        title: "图组：选几张图，放在一个框里左右切换",
        icon: GROUP_ICON,
        handler: {
          type: "action",
          async click(ctx) {
            const files = await selectImageFiles();
            await insertUploads(
              ctx.editor as unknown as CodeMirrorLike,
              files,
              options,
              { group: true }
            );
          },
        },
      },
    ],
    editorEffect(ctx) {
      const editor = ctx.editor as unknown as CodeMirrorLike;
      const onPaste = (_: unknown, event: ClipboardEvent) => {
        const files = pickImageFiles(event.clipboardData?.files);
        if (!files.length) return;
        event.preventDefault();
        // 粘贴的多是截图：按屏幕缩放写上显示宽度
        void insertUploads(editor, files, options, {
          scale: window.devicePixelRatio,
        });
      };
      const onDrop = (_: unknown, event: DragEvent) => {
        const files = pickImageFiles(event.dataTransfer?.files);
        if (!files.length) return;
        event.preventDefault();
        // 放在松手的位置（clientX / clientY 是相对窗口的）
        editor.setCursor(
          editor.coordsChar(
            { left: event.clientX, top: event.clientY },
            "window"
          )
        );
        void insertUploads(editor, files, options);
      };
      editor.on("paste", onPaste as (...args: never[]) => void);
      editor.on("drop", onDrop as (...args: never[]) => void);
      return () => {
        editor.off("paste", onPaste as (...args: never[]) => void);
        editor.off("drop", onDrop as (...args: never[]) => void);
      };
    },
  };
}
