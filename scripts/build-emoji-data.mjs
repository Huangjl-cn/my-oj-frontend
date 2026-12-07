// 生成表情面板的数据 src/constants/emojiData.ts。
// 数据来自 emojibase-data（MIT），中文名和关键词来自 Unicode CLDR（Unicode License）。
// 用法：先下载 https://cdn.jsdelivr.net/npm/emojibase-data@18.0.0/zh/data.json，
//      node scripts/build-emoji-data.mjs <data.json 的路径>
// 只放 Windows 10 也能显示的（Emoji 12.0 及以前），不放国旗（Windows 显示成两个字母）、组件和肤色。
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MAX_VERSION = 12;
// emojibase 的分组 → 面板的分类；2 是组件、9 是国旗，不要
const GROUPS = {
  0: "smileys",
  1: "people",
  3: "nature",
  4: "food",
  5: "travel",
  6: "activities",
  7: "objects",
  8: "symbols",
};

const source = process.argv[2];
if (!source) {
  console.error(
    "用法：node scripts/build-emoji-data.mjs <emojibase zh/data.json>"
  );
  process.exit(1);
}
const data = JSON.parse(readFileSync(source, "utf8"));
const clean = (value) => String(value ?? "").replace(/[\s`\\|$]+/g, "");
const lines = {};
let count = 0;
for (const item of [...data].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
  const group = GROUPS[item.group];
  if (!group || (item.version ?? 99) > MAX_VERSION || !item.emoji) continue;
  const label = clean(item.label);
  const tags = [...new Set((item.tags ?? []).map(clean).filter(Boolean))]
    .filter((tag) => tag !== label)
    .join(",");
  (lines[group] ??= []).push(`${item.emoji} ${label} ${tags}`.trim());
  count += 1;
}

const body = Object.entries(lines)
  .map(([group, items]) => `#${group}\n${items.join("\n")}`)
  .join("\n");
const out = `/**
 * 表情面板的数据（${count} 个），由 scripts/build-emoji-data.mjs 生成，不要手改。
 * 来自 emojibase-data 18（MIT）和 Unicode CLDR 的中文名、关键词（Unicode License）。
 * 格式：「#分类」一行，之后每行「表情 中文名 关键词,关键词」
 */
export const EMOJI_DATA = \`${body}\`;
`;
const target = fileURLToPath(
  new URL("../src/constants/emojiData.ts", import.meta.url)
);
writeFileSync(target, out);
console.log(`${count} 个表情 → ${target}`);
