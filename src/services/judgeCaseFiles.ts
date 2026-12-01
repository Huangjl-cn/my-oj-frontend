/**
 * 用例文件：zip 的读写（只用浏览器自带的能力）和按文件名里的数字把 .in / .out 配成对。
 */

export type TextFile = { name: string; text: string };

export type CaseFilePair = {
  /** 文件名里的数字 */
  number: number;
  input: TextFile;
  output?: TextFile;
};

const utf8 = new TextEncoder();
const decoder = new TextDecoder();

const inflateRaw = async (bytes: Uint8Array) => {
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** 读 zip 里的文件（支持不压缩和 deflate） */
export const readZip = async (buffer: ArrayBuffer): Promise<TextFile[]> => {
  const view = new DataView(buffer);
  let end = -1;
  for (
    let i = buffer.byteLength - 22;
    i >= Math.max(0, buffer.byteLength - 65557);
    i--
  ) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("不是有效的 zip 文件");
  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const files: TextFile[] = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("zip 文件损坏");
    }
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(
      new Uint8Array(buffer, offset + 46, nameLength)
    );
    offset += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith("/")) continue;
    const dataStart =
      localOffset +
      30 +
      view.getUint16(localOffset + 26, true) +
      view.getUint16(localOffset + 28, true);
    const data = new Uint8Array(buffer, dataStart, compressedSize);
    let bytes: Uint8Array;
    if (method === 0) bytes = data;
    else if (method === 8) bytes = await inflateRaw(data);
    else throw new Error(`${name} 用了不支持的压缩方式`);
    files.push({ name, text: decoder.decode(bytes) });
  }
  return files;
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const crc32 = (bytes: Uint8Array) => {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

/** 拼一个不压缩的 zip */
export const makeZipBytes = (files: TextFile[]): Uint8Array => {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dosDate =
    ((now.getFullYear() - 1980) << 9) |
    ((now.getMonth() + 1) << 5) |
    now.getDate();
  for (const file of files) {
    const name = utf8.encode(file.name);
    const data = utf8.encode(file.text);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(14, dosDate, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const result = new Uint8Array(
    all.reduce((sum, part) => sum + part.length, 0)
  );
  let position = 0;
  for (const part of all) {
    result.set(part, position);
    position += part.length;
  }
  return result;
};

/** 按文件名里的数字配对：1.in 和 1.out 是同一个用例；配不上的说明原因 */
export const pairCaseFiles = (files: TextFile[]) => {
  const groups = new Map<number, { input?: TextFile; output?: TextFile }>();
  const skipped: string[] = [];
  for (const file of files) {
    const base = file.name.split("/").pop() ?? file.name;
    if (
      file.name.startsWith("__MACOSX") ||
      base.startsWith(".") ||
      base === ""
    ) {
      continue;
    }
    const ext = /\.([^.]+)$/.exec(base)?.[1]?.toLowerCase();
    const kind =
      ext === "in" ? "input" : ext === "out" || ext === "ans" ? "output" : null;
    if (!kind || !ext) {
      skipped.push(`${base}：不是 .in / .out`);
      continue;
    }
    const digits = base.slice(0, -(ext.length + 1)).match(/\d+/g);
    if (!digits) {
      skipped.push(`${base}：文件名里没有数字`);
      continue;
    }
    if (digits.length > 1) {
      skipped.push(`${base}：文件名里有多段数字`);
      continue;
    }
    const number = Number(digits[0]);
    const group = groups.get(number) ?? {};
    group[kind] = file;
    groups.set(number, group);
  }
  const pairs: CaseFilePair[] = [];
  for (const number of [...groups.keys()].sort((a, b) => a - b)) {
    const group = groups.get(number);
    if (!group) continue;
    if (!group.input) {
      skipped.push(`${group.output?.name.split("/").pop()}：没有对应的 .in`);
      continue;
    }
    pairs.push({ number, input: group.input, output: group.output });
  }
  return { pairs, skipped };
};

/** 读用户选的文件：zip 解开，其余当文本 */
export const readCaseFiles = async (fileList: Iterable<File>) => {
  const files: TextFile[] = [];
  const errors: string[] = [];
  for (const file of fileList) {
    if (/\.zip$/i.test(file.name)) {
      try {
        files.push(...(await readZip(await file.arrayBuffer())));
      } catch (error) {
        errors.push(
          `${file.name}：${error instanceof Error ? error.message : "读不出来"}`
        );
      }
    } else {
      files.push({ name: file.name, text: await file.text() });
    }
  }
  return { files, errors };
};

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
