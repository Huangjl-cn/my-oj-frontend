import { resizeImageSource } from "@/components/editor/markdownImages";

/**
 * 编辑器预览里拖图片改大小：鼠标移到图片上，右下角出现一个小方块，拖动时图片跟着变，
 * 松手把宽度写回源码（`![说明|宽](地址)`，Obsidian 的写法）；双击图片恢复原始大小（去掉宽度）。
 * 按图片在源码里的位置（markdownFigures 写在 data-src-start / data-src-end 上）改，能用 Ctrl+Z 撤销
 */

/** 只用到 CodeMirror 的这几样 */
export interface SourceEditor {
  getValue(): string;
  posFromIndex(index: number): { line: number; ch: number };
  replaceRange(
    text: string,
    from: { line: number; ch: number },
    to?: { line: number; ch: number }
  ): void;
}

/** 拖到多窄为止 */
const MIN_WIDTH = 24;
/** 小方块的一半，让它的中心对准图片的右下角 */
const HANDLE_HALF = 7;

/** 把源码里这张图的宽度改成 width（null = 去掉）；源码已经变了、对不上时不动，返回 false */
export const writeImageWidth = (
  editor: SourceEditor,
  img: HTMLElement,
  width: number | null
): boolean => {
  const start = Number(img.dataset.srcStart);
  const end = Number(img.dataset.srcEnd);
  if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) {
    return false;
  }
  const replacement = resizeImageSource(editor.getValue(), start, end, width);
  if (replacement === null) return false;
  editor.replaceRange(
    replacement,
    editor.posFromIndex(start),
    editor.posFromIndex(end)
  );
  return true;
};

export const setupImageResize = (
  root: HTMLElement,
  editor: SourceEditor
): (() => void) => {
  const handle = document.createElement("div");
  handle.className = "md-resize-handle";
  handle.hidden = true;
  handle.title = "拖动改大小，双击图片恢复原始大小";
  handle.setAttribute("aria-hidden", "true");

  let target: HTMLImageElement | null = null;
  let drag: {
    img: HTMLImageElement;
    startX: number;
    startWidth: number;
    maxWidth: number;
    width: number;
  } | null = null;

  const previewOf = (element: Element | null) =>
    element?.closest?.(".bytemd-preview") as HTMLElement | null;

  const imageAt = (element: Element | null) => {
    const img = element?.closest?.("img[data-src-start]");
    return img instanceof HTMLImageElement &&
      previewOf(img) &&
      !img.classList.contains("img-broken")
      ? img
      : null;
  };

  /** 小方块放到图片右下角（放在预览的滚动层里，跟着内容滚） */
  const place = (img: HTMLImageElement) => {
    const preview = previewOf(img);
    if (!preview) return;
    if (handle.parentElement !== preview) preview.appendChild(handle);
    const box = img.getBoundingClientRect();
    const host = preview.getBoundingClientRect();
    handle.style.left = `${
      box.right - host.left + preview.scrollLeft - HANDLE_HALF
    }px`;
    handle.style.top = `${
      box.bottom - host.top + preview.scrollTop - HANDLE_HALF
    }px`;
    handle.hidden = false;
  };

  const hide = () => {
    if (drag) return;
    handle.hidden = true;
    target = null;
  };

  const onPointerMove = (event: PointerEvent) => {
    if (drag || event.target === handle) return;
    const img = imageAt(event.target as Element | null);
    if (img) {
      target = img;
      place(img);
    } else {
      hide();
    }
  };

  const onHandleDown = (event: PointerEvent) => {
    if (!target || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    handle.setPointerCapture?.(event.pointerId);
    const body = target.closest(".markdown-body") as HTMLElement | null;
    const startWidth = target.getBoundingClientRect().width;
    drag = {
      img: target,
      startX: event.clientX,
      startWidth,
      maxWidth: body?.clientWidth || Infinity,
      width: startWidth,
    };
    handle.classList.add("is-dragging");
  };

  const onHandleMove = (event: PointerEvent) => {
    if (!drag) return;
    const width = Math.round(
      Math.min(
        drag.maxWidth,
        Math.max(MIN_WIDTH, drag.startWidth + event.clientX - drag.startX)
      )
    );
    drag.width = width;
    drag.img.style.width = `${width}px`;
    drag.img.style.height = "auto";
    place(drag.img);
  };

  const onHandleUp = () => {
    if (!drag) return;
    const { img, width, startWidth } = drag;
    drag = null;
    handle.classList.remove("is-dragging");
    if (Math.abs(width - startWidth) < 2) return;
    // 写回源码后预览会重新渲染，小方块等鼠标再移到图上时再出来
    if (writeImageWidth(editor, img, width)) hide();
  };

  const onDoubleClick = (event: MouseEvent) => {
    const img = imageAt(event.target as Element | null);
    if (!img?.dataset.width) return;
    event.preventDefault();
    if (writeImageWidth(editor, img, null)) hide();
  };

  const onScroll = () => {
    if (drag) return;
    if (target?.isConnected) place(target);
    else hide();
  };

  root.addEventListener("pointermove", onPointerMove);
  root.addEventListener("pointerleave", hide);
  root.addEventListener("dblclick", onDoubleClick);
  root.addEventListener("scroll", onScroll, true);
  handle.addEventListener("pointerdown", onHandleDown);
  handle.addEventListener("pointermove", onHandleMove);
  handle.addEventListener("pointerup", onHandleUp);
  handle.addEventListener("pointercancel", onHandleUp);
  return () => {
    root.removeEventListener("pointermove", onPointerMove);
    root.removeEventListener("pointerleave", hide);
    root.removeEventListener("dblclick", onDoubleClick);
    root.removeEventListener("scroll", onScroll, true);
    handle.remove();
  };
};
