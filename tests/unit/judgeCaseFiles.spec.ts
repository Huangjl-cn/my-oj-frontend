import {
  makeZipBytes,
  pairCaseFiles,
  readZip,
} from "@/services/judgeCaseFiles";

const toArrayBuffer = (bytes: Uint8Array) =>
  bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;

describe("judge case files", () => {
  it("writes and reads back a zip", async () => {
    const files = [
      { name: "1.in", text: "[2,7,11,15]\n9\n" },
      { name: "1.out", text: "[0,1]\n" },
      { name: "中文.in", text: '"你好"\n' },
    ];

    expect(await readZip(toArrayBuffer(makeZipBytes(files)))).toEqual(files);
  });

  it("rejects files that are not zips", async () => {
    await expect(readZip(new ArrayBuffer(30))).rejects.toThrow(
      "不是有效的 zip 文件"
    );
  });

  it("pairs inputs and outputs by the number in the name", () => {
    const { pairs, skipped } = pairCaseFiles([
      { name: "data/2.in", text: "b" },
      { name: "data/2.ans", text: "B" },
      { name: "data/10.in", text: "c" },
      { name: "case1.in", text: "a" },
      { name: "case1.out", text: "A" },
      { name: "readme.txt", text: "" },
      { name: "T1-3.in", text: "" },
      { name: "sample.in", text: "" },
      { name: "5.out", text: "" },
      { name: "__MACOSX/._1.in", text: "" },
    ]);

    expect(
      pairs.map((pair) => [pair.number, pair.input.text, pair.output?.text])
    ).toEqual([
      [1, "a", "A"],
      [2, "b", "B"],
      [10, "c", undefined],
    ]);
    expect(skipped).toEqual([
      "readme.txt：不是 .in / .out",
      "T1-3.in：文件名里有多段数字",
      "sample.in：文件名里没有数字",
      "5.out：没有对应的 .in",
    ]);
  });
});
