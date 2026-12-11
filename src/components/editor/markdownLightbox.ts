import "@/components/editor/markdownLightbox.css";

import { captionOfAlt } from "@/components/editor/markdownImages";

/**
 * 点开看大图：点正文里的图片、画的图（链接里的图片照旧打开链接），盖住整个窗口显示；
 * 图组里点开的可以接着左右切。Esc、点任意处、右上角 × 关掉；打开时页面不滚动，关掉后焦点回到原处。
 * 不用 Vue：MdViewer 的正文是 ByteMD 直接写的 HTML，这里在 body 上挂一层就行。
 * 头像也用它（UserAvatar 的 zoomable）：按给的尺寸、圆形显示
 */

/** 图片最多放大到原图的几倍（再大就糊了）；画的图是矢量的，可以放大更多 */
const MAX_SCALE = { image: 2, svg: 3 };
/** 大图最多占窗口的多少 */
const VIEW = { width: 0.92, height: 0.82 };

export interface LightboxEntry {
  media: HTMLImageElement | SVGSVGElement;
  caption: string;
  /** 按这个大小显示（窗口放不下再缩小），不看原图多大 */
  size?: { width: number; height: number };
  /** 显示成圆形（头像） */
  round?: boolean;
}

/** 等比缩放到 maxWidth × maxHeight 以内，最多放大 maxScale 倍 */
export const fitSize = (
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number,
  maxScale: number
) => {
  const scale = Math.min(maxWidth / width, maxHeight / height, maxScale);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
};

const naturalSize = (media: HTMLImageElement | SVGSVGElement) => {
  if (media instanceof SVGSVGElement) {
    const box = media.viewBox?.baseVal;
    return {
      width: box?.width || Number(media.getAttribute("width")) || 300,
      height: box?.height || Number(media.getAttribute("height")) || 150,
    };
  }
  return {
    width: media.naturalWidth || 300,
    height: media.naturalHeight || 150,
  };
};

const SVG_NS = "http://www.w3.org/2000/svg";

const icon = (path: string) => {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  svg.setAttribute("aria-hidden", "true");
  const line = document.createElementNS(SVG_NS, "path");
  line.setAttribute("d", path);
  svg.appendChild(line);
  return svg;
};

const button = (className: string, label: string, path: string) => {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.setAttribute("aria-label", label);
  element.appendChild(icon(path));
  return element;
};

interface Open {
  overlay: HTMLElement;
  entries: LightboxEntry[];
  index: number;
  show: (index: number) => void;
  cleanup: () => void;
}

let current: Open | null = null;

export const isLightboxOpen = () => current !== null;

export const closeLightbox = () => {
  const open = current;
  if (!open) return;
  current = null;
  open.cleanup();
};

export const openLightbox = (entries: LightboxEntry[], start: number) => {
  closeLightbox();
  if (!entries.length) return;

  const overlay = document.createElement("div");
  overlay.className = "md-lightbox";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "查看大图");

  const stage = document.createElement("div");
  stage.className = "md-lightbox-stage";
  const close = button("md-lightbox-close", "关闭", "M6 6l12 12M18 6 6 18");
  const prev = button("md-lightbox-nav is-prev", "上一张", "m15 18-6-6 6-6");
  const next = button("md-lightbox-nav is-next", "下一张", "m9 18 6-6-6-6");
  const foot = document.createElement("div");
  foot.className = "md-lightbox-foot";
  const caption = document.createElement("span");
  caption.className = "md-lightbox-caption";
  const count = document.createElement("span");
  count.className = "md-lightbox-count";
  foot.append(caption, count);
  overlay.append(stage, close, foot);
  if (entries.length > 1) overlay.append(prev, next);

  let shown: HTMLElement | SVGSVGElement | null = null;
  let index = 0;

  const fit = () => {
    if (!shown) return;
    const { media, size: wanted } = entries[index];
    const natural = wanted ?? naturalSize(media);
    let maxScale = MAX_SCALE.image;
    if (wanted) maxScale = 1;
    else if (media instanceof SVGSVGElement) maxScale = MAX_SCALE.svg;
    const size = fitSize(
      natural.width,
      natural.height,
      window.innerWidth * VIEW.width,
      window.innerHeight * VIEW.height,
      maxScale
    );
    shown.style.width = `${size.width}px`;
    shown.style.height = `${size.height}px`;
  };

  const show = (target: number) => {
    index = Math.min(entries.length - 1, Math.max(0, target));
    if (current) current.index = index;
    const { media, caption: text, round } = entries[index];
    if (media instanceof SVGSVGElement) {
      const copy = media.cloneNode(true) as SVGSVGElement;
      copy.removeAttribute("style");
      copy.removeAttribute("width");
      copy.removeAttribute("height");
      shown = copy;
    } else {
      const image = new Image();
      image.src = media.currentSrc || media.src;
      image.alt = media.alt;
      image.referrerPolicy = "no-referrer";
      shown = image;
    }
    shown.classList.add("md-lightbox-media");
    if (round) shown.classList.add("is-round");
    stage.replaceChildren(shown);
    fit();
    caption.textContent = text;
    count.textContent =
      entries.length > 1 ? `${index + 1} / ${entries.length}` : "";
    foot.hidden = !text && entries.length < 2;
    prev.disabled = index === 0;
    next.disabled = index === entries.length - 1;
  };

  const onKeydown = (event: KeyboardEvent) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === "Escape") closeLightbox();
    else if (delta) show(index + delta);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const onClick = (event: MouseEvent) => {
    const nav = (event.target as Element | null)?.closest?.(".md-lightbox-nav");
    if (nav) {
      show(index + (nav.classList.contains("is-prev") ? -1 : 1));
      return;
    }
    closeLightbox();
  };

  const returnFocus = document.activeElement as HTMLElement | null;
  const root = document.documentElement;
  const overflow = root.style.overflow;
  root.style.overflow = "hidden";
  document.body.appendChild(overlay);
  overlay.addEventListener("click", onClick);
  document.addEventListener("keydown", onKeydown, true);
  window.addEventListener("resize", fit);

  current = {
    overlay,
    entries,
    index: 0,
    show,
    cleanup: () => {
      document.removeEventListener("keydown", onKeydown, true);
      window.removeEventListener("resize", fit);
      overlay.remove();
      root.style.overflow = overflow;
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    },
  };
  show(start);
  close.focus({ preventScroll: true });
};

/** 能点开的：正文里的图片和画的图；链接里的、加载失败的、还没加载出来的不点开 */
const mediaFrom = (target: Element | null, root: HTMLElement) => {
  const media = target?.closest?.("img, svg.md-dg-svg") as
    | HTMLImageElement
    | SVGSVGElement
    | null;
  if (!media || !root.contains(media) || media.closest("a, button"))
    return null;
  if (media instanceof HTMLImageElement) {
    if (media.classList.contains("img-broken") || !media.naturalWidth) {
      return null;
    }
  }
  return media;
};

const captionOf = (media: HTMLImageElement | SVGSVGElement) =>
  media instanceof HTMLImageElement
    ? captionOfAlt(media.alt)
    : media.closest("figure")?.querySelector("figcaption")?.textContent ?? "";

/** 正文上的点击：点到图就打开（图组里的带上整组） */
export const openLightboxFrom = (event: MouseEvent, root: HTMLElement) => {
  const media = mediaFrom(event.target as Element | null, root);
  if (!media) return;
  event.preventDefault();
  const gallery = media.closest(".md-gallery");
  if (!gallery) {
    openLightbox([{ media, caption: captionOf(media) }], 0);
    return;
  }
  const items = Array.from(
    gallery.querySelectorAll<HTMLElement>(
      ":scope > .md-gallery-stage > .md-gallery-item"
    )
  );
  const entries = items
    .map((item) => ({
      media: item.querySelector<HTMLImageElement | SVGSVGElement>(
        ":scope > img, :scope > svg"
      ),
      caption: item.dataset.caption ?? "",
    }))
    .filter(
      (entry): entry is LightboxEntry =>
        entry.media instanceof SVGSVGElement ||
        (entry.media instanceof HTMLImageElement &&
          entry.media.naturalWidth > 0)
    );
  openLightbox(
    entries,
    Math.max(
      0,
      entries.findIndex((entry) => entry.media === media)
    )
  );
};
