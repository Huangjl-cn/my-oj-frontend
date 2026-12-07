// 生成介绍页标语用的字体 src/assets/fonts/slogan-serif.woff2：从思源宋体里只截出标语用到的字，几 KB。
// 字体是 Noto Serif CJK SC（即思源宋体，SIL OFL 1.1），版权和许可证信息留在字体文件里。
// 改了 WelcomeView.vue 里的标语，就要重新跑一次：
//   npm i --no-save harfbuzzjs@1 wawoff2@2
//   node scripts/build-slogan-font.mjs <NotoSerifCJK-Regular.ttc 或 NotoSerifSC-Regular.otf> "在题海里，慢慢游。"
// .ttc 里有日韩简繁好几套字形，默认取第 3 套（序号 2，简体中文）；别的序号用环境变量 FACE 指定。
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const wawoff2 = require("wawoff2");

const [source, text] = process.argv.slice(2);
if (!source || !text) {
  console.error(
    '用法：node scripts/build-slogan-font.mjs <字体文件> "标语"（先 npm i --no-save harfbuzzjs@1 wawoff2@2）'
  );
  process.exit(1);
}
const output = fileURLToPath(
  new URL("../src/assets/fonts/slogan-serif.woff2", import.meta.url)
);
const face = source.toLowerCase().endsWith(".ttc")
  ? Number(process.env.FACE ?? 2)
  : 0;

// 留下的名字：0 版权、1-6 字体名、13 许可证、14 许可证网址（OFL 要求随字体带上版权和许可证）
const NAME_IDS = [0, 1, 2, 3, 4, 5, 6, 13, 14];
const HB_MEMORY_MODE_WRITABLE = 2;
const HB_SUBSET_SETS_NAME_ID = 4;
const HB_SUBSET_SETS_LAYOUT_FEATURE_TAG = 6;

const { instance } = await WebAssembly.instantiate(
  readFileSync(require.resolve("harfbuzzjs/dist/harfbuzz-subset.wasm"))
);
const hb = instance.exports;
hb._initialize();
const heap = () => new Uint8Array(hb.memory.buffer);

const font = readFileSync(source);
const fontPtr = hb.malloc(font.byteLength);
heap().set(font, fontPtr);
const blob = hb.hb_blob_create(
  fontPtr,
  font.byteLength,
  HB_MEMORY_MODE_WRITABLE,
  0,
  0
);
const fontFace = hb.hb_face_create(blob, face);
hb.hb_blob_destroy(blob);

const input = hb.hb_subset_input_create_or_fail();
// 排版特性全留（标点挤压之类）
const features = hb.hb_subset_input_set(
  input,
  HB_SUBSET_SETS_LAYOUT_FEATURE_TAG
);
hb.hb_set_clear(features);
hb.hb_set_invert(features);
const names = hb.hb_subset_input_set(input, HB_SUBSET_SETS_NAME_ID);
for (const id of NAME_IDS) hb.hb_set_add(names, id);
const unicodes = hb.hb_subset_input_unicode_set(input);
const chars = [...new Set(text.replace(/\s/g, ""))];
for (const char of chars) hb.hb_set_add(unicodes, char.codePointAt(0));

const subset = hb.hb_subset_or_fail(fontFace, input);
hb.hb_subset_input_destroy(input);
if (!subset) throw new Error("截取失败：字体文件不对，或者 FACE 序号超出范围");
const result = hb.hb_face_reference_blob(subset);
const offset = hb.hb_blob_get_data(result, 0);
const length = hb.hb_blob_get_length(result);
const otf = Buffer.from(heap().subarray(offset, offset + length));
hb.hb_blob_destroy(result);
hb.hb_face_destroy(subset);
hb.hb_face_destroy(fontFace);
hb.free(fontPtr);

const woff2 = Buffer.from(await wawoff2.compress(otf));
writeFileSync(output, woff2);
console.log(
  `${chars.join("")}：${chars.length} 个字，${woff2.length} 字节 → ${output}`
);
