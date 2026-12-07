/**
 * 有未读时浏览器标签标题前面加「(3) 」。别的页面改了标题（比如做题页换成题名）也会补上：
 * 看着 <title> 的变化，没有前缀就加回去。
 */
const PREFIX = /^\(\d+\+?\) /;

let count = 0;
let observer: MutationObserver | null = null;

export const withCount = (title: string, value: number) => {
  const base = title.replace(PREFIX, "");
  if (value <= 0) return base;
  return `(${value > 99 ? "99+" : value}) ${base}`;
};

const apply = () => {
  const next = withCount(document.title, count);
  if (next !== document.title) document.title = next;
};

export const setTitleCount = (value: number) => {
  count = Math.max(0, value);
  apply();
  if (!observer && typeof MutationObserver !== "undefined") {
    const title = document.querySelector("title");
    if (!title) return;
    observer = new MutationObserver(apply);
    observer.observe(title, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }
};
