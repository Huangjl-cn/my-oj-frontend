/**
 * 图组（markdownFigures 生成的 .md-gallery）：一个框里左右切换几张图片 / 画的图，没有缩略图。
 *
 * 框的大小：
 * - 宽 = 组里最宽的那张想要的宽度（写了 |300 就是 300，否则是图片原本的宽），不超过正文宽，至少 200（下面一行放得下说明和切换）；
 * - 高 = 每张缩到这个宽度以内后最高的那张，不超过屏幕高度的六成（太长的图整体缩小放进去，点开看大图）；
 *   外面可以用 CSS 变量 --md-gallery-max-height 压得更矮（笔记卡片里是 160px）；
 * - 矮的、窄的图在框里居中，四周留出框的底色，不裁切、不变形；
 * - 图都加载完就定下来，之后怎么切都不变；只有正文变宽变窄时重新算。
 *
 * 切换：框下面的左右按钮（不压在图上）、框获得焦点时按 ← →、手机上左右滑。两头的按钮变灰，不循环
 */

/** 框最高占屏幕高度的多少 */
export const MAX_HEIGHT_RATIO = 0.6;
/** 外面压低框的高度用的 CSS 变量（像素） */
export const MAX_HEIGHT_VAR = "--md-gallery-max-height";
const MIN_HEIGHT = 80;
/** 框最窄多宽：下面一行要放得下说明和 ‹ 1 / 3 › */
const MIN_WIDTH = 200;
/** 加载完之前、加载失败的图按这个大小占位 */
const PLACEHOLDER = { width: 320, ratio: 16 / 9 };

export interface ItemSize {
  /** 想显示多宽（CSS 像素） */
  width: number;
  /** 宽 / 高 */
  ratio: number;
}

export interface GalleryBox {
  width: number;
  height: number;
  /** 每一项在框里显示的大小 */
  items: { width: number; height: number }[];
}

/** 按每一项的大小算框和每一项显示多大（纯函数） */
export const galleryBox = (
  containerWidth: number,
  sizes: (ItemSize | null)[],
  maxHeight: number
): GalleryBox => {
  const known = sizes.map((size) => size ?? PLACEHOLDER);
  const width = Math.max(
    1,
    Math.min(
      containerWidth,
      Math.max(MIN_WIDTH, ...known.map((size) => size.width))
    )
  );
  const fitted = known.map((size) => {
    const w = Math.min(width, size.width);
    return { width: w, height: w / size.ratio };
  });
  const height = Math.max(
    MIN_HEIGHT,
    Math.min(maxHeight, Math.max(...fitted.map((size) => size.height)))
  );
  const items = fitted.map((size) => {
    const scale = Math.min(1, height / size.height);
    return {
      width: Math.round(size.width * scale),
      height: Math.round(size.height * scale),
    };
  });
  return { width: Math.round(width), height: Math.round(height), items };
};

/** 框最高多高：屏幕高度的六成；CSS 变量写了更矮的就用它（纯函数，cssValue 是变量的值，没写是空串） */
export const galleryMaxHeight = (cssValue: string, viewportHeight: number) => {
  const byViewport = viewportHeight * MAX_HEIGHT_RATIO;
  const limit = Number.parseFloat(cssValue);
  return limit > 0 ? Math.min(limit, byViewport) : byViewport;
};

// region 读 DOM

const itemsOf = (gallery: Element) =>
  Array.from(
    gallery.querySelectorAll<HTMLElement>(
      ":scope > .md-gallery-stage > .md-gallery-item"
    )
  );

const mediaOf = (item: Element) =>
  item.querySelector<HTMLImageElement | SVGSVGElement>(
    ":scope > img, :scope > svg"
  );

/** 一项想显示的大小；图片还没加载完、加载失败时返回 null */
export const sizeOfMedia = (
  media: HTMLImageElement | SVGSVGElement | null
): ItemSize | null => {
  if (!media) return null;
  if (media instanceof SVGSVGElement) {
    const box = media.viewBox?.baseVal;
    const width = box?.width || Number(media.getAttribute("width")) || 0;
    const height = box?.height || Number(media.getAttribute("height")) || 0;
    return width && height ? { width, ratio: width / height } : null;
  }
  if (!media.complete || !media.naturalWidth || !media.naturalHeight) {
    return null;
  }
  const ratio = media.naturalWidth / media.naturalHeight;
  const wanted = Number(media.dataset.width);
  return { width: wanted > 0 ? wanted : media.naturalWidth, ratio };
};

/** 组里的图片都有结果了（加载完或失败） */
const settled = (gallery: Element) =>
  itemsOf(gallery).every((item) => {
    const media = mediaOf(item);
    return !(media instanceof HTMLImageElement) || media.complete;
  });

// endregion

/** 按现在的大小排一次（正文宽度变了、有图加载完时调用） */
export const layoutGallery = (gallery: HTMLElement) => {
  const stage = gallery.querySelector<HTMLElement>(".md-gallery-stage");
  if (!stage) return;
  const items = itemsOf(gallery);
  const containerWidth =
    gallery.clientWidth || gallery.getBoundingClientRect().width;
  if (!containerWidth) return;
  const box = galleryBox(
    containerWidth,
    items.map((item) => sizeOfMedia(mediaOf(item))),
    galleryMaxHeight(
      getComputedStyle(gallery).getPropertyValue(MAX_HEIGHT_VAR),
      window.innerHeight
    )
  );
  stage.style.width = `${box.width}px`;
  stage.style.height = `${box.height}px`;
  const foot = gallery.querySelector<HTMLElement>(".md-gallery-foot");
  if (foot) foot.style.width = `${box.width}px`;
  items.forEach((item, index) => {
    const media = mediaOf(item);
    if (!media) return;
    const size = box.items[index];
    media.style.width = `${size.width}px`;
    media.style.height = `${size.height}px`;
    media.style.maxWidth = "none";
    media.style.minWidth = "0";
  });
  gallery.classList.toggle("is-settled", settled(gallery));
};

/** 当前是第几张 */
export const activeIndex = (gallery: Element) =>
  Math.max(
    0,
    itemsOf(gallery).findIndex((item) => item.classList.contains("is-active"))
  );

/** 切到第 index 张（超出两头就停在两头） */
export const showGalleryItem = (gallery: Element, index: number) => {
  const items = itemsOf(gallery);
  if (!items.length) return;
  const target = Math.min(items.length - 1, Math.max(0, index));
  items.forEach((item, i) => {
    item.classList.toggle("is-active", i === target);
    if (i === target) item.removeAttribute("aria-hidden");
    else item.setAttribute("aria-hidden", "true");
  });
  const caption = gallery.querySelector(".md-gallery-caption");
  if (caption) caption.textContent = items[target].dataset.caption ?? "";
  const count = gallery.querySelector(".md-gallery-count");
  if (count) count.textContent = `${target + 1} / ${items.length}`;
  const prev = gallery.querySelector<HTMLButtonElement>(
    ".md-gallery-nav.is-prev"
  );
  const next = gallery.querySelector<HTMLButtonElement>(
    ".md-gallery-nav.is-next"
  );
  if (prev) prev.disabled = target === 0;
  if (next) next.disabled = target === items.length - 1;
};

const step = (gallery: Element, delta: number) =>
  showGalleryItem(gallery, activeIndex(gallery) + delta);

/** 手机上左右滑多远算切换 */
const SWIPE_DISTANCE = 40;

/**
 * 正文里所有图组：排好大小，接上按钮、键盘、滑动。返回清理函数（ByteMD 每次重新渲染都会先清理再调用）
 */
export const setupGalleries = (root: HTMLElement): (() => void) => {
  const galleries = () =>
    Array.from(root.querySelectorAll<HTMLElement>(".md-gallery"));
  const relayout = () => galleries().forEach(layoutGallery);
  relayout();

  // 图片的 load / error 不冒泡，在捕获阶段接
  const onLoad = (event: Event) => {
    const gallery = (event.target as Element | null)?.closest?.(".md-gallery");
    if (gallery instanceof HTMLElement) layoutGallery(gallery);
  };

  const onClick = (event: MouseEvent) => {
    const button = (event.target as Element | null)?.closest?.(
      ".md-gallery-nav"
    );
    const gallery = button?.closest(".md-gallery");
    if (!button || !gallery) return;
    event.preventDefault();
    event.stopPropagation();
    step(gallery, button.classList.contains("is-prev") ? -1 : 1);
  };

  const onKeydown = (event: KeyboardEvent) => {
    const gallery = event.target as Element | null;
    if (!gallery?.classList?.contains("md-gallery")) return;
    const delta = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    step(gallery, delta);
  };

  let swipe: { x: number; y: number; gallery: Element } | null = null;
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    const gallery = (event.target as Element | null)?.closest?.(".md-gallery");
    swipe = gallery ? { x: event.clientX, y: event.clientY, gallery } : null;
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
      step(swipe.gallery, dx < 0 ? 1 : -1);
    }
    swipe = null;
  };

  const observer =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(relayout);
  observer?.observe(root);
  window.addEventListener("resize", relayout);
  root.addEventListener("load", onLoad, true);
  root.addEventListener("error", onLoad, true);
  root.addEventListener("click", onClick, true);
  root.addEventListener("keydown", onKeydown);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("pointerup", onPointerUp);
  return () => {
    observer?.disconnect();
    window.removeEventListener("resize", relayout);
    root.removeEventListener("load", onLoad, true);
    root.removeEventListener("error", onLoad, true);
    root.removeEventListener("click", onClick, true);
    root.removeEventListener("keydown", onKeydown);
    root.removeEventListener("pointerdown", onPointerDown);
    root.removeEventListener("pointerup", onPointerUp);
  };
};
