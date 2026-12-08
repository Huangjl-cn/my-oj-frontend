/**
 * 看不见的人机校验（工作量证明），和后端 account/ProofOfWork 对应：
 * 找一个由数字组成的 nonce，让 SHA-256(challenge + nonce) 的开头有 difficulty 个 0 比特。
 * 浏览器自带的 crypto.subtle 每算一次都要异步等一下，几十万次太慢，所以这里自己实现 SHA-256；
 * 题目开头那几整块先算好（midstate），每试一个 nonce 只算最后一两块。在 pow.worker.ts 里跑，不卡页面
 */

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const INIT = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
  0x1f83d9ab, 0x5be0cd19,
];

/** 处理一块（64 字节），结果写回 state；w 是 64 个字的工作区，反复用 */
const compress = (
  state: Uint32Array,
  block: Uint8Array,
  offset: number,
  w: Uint32Array
) => {
  for (let i = 0; i < 16; i++) {
    const j = offset + i * 4;
    w[i] =
      (block[j] << 24) |
      (block[j + 1] << 16) |
      (block[j + 2] << 8) |
      block[j + 3];
  }
  for (let i = 16; i < 64; i++) {
    const x = w[i - 15];
    const y = w[i - 2];
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
  }
  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];
  for (let i = 0; i < 64; i++) {
    const s1 =
      ((e >>> 6) | (e << 26)) ^
      ((e >>> 11) | (e << 21)) ^
      ((e >>> 25) | (e << 7));
    const t1 = (h + s1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
    const s0 =
      ((a >>> 2) | (a << 30)) ^
      ((a >>> 13) | (a << 19)) ^
      ((a >>> 22) | (a << 10));
    const t2 = (s0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g;
    g = f;
    f = e;
    e = (d + t1) | 0;
    d = c;
    c = b;
    b = a;
    a = (t1 + t2) | 0;
  }
  state[0] += a;
  state[1] += b;
  state[2] += c;
  state[3] += d;
  state[4] += e;
  state[5] += f;
  state[6] += g;
  state[7] += h;
};

/** 在 buffer 的 length 处补上 SHA-256 的结尾（0x80、补 0、总比特数），返回一共几块 */
const pad = (buffer: Uint8Array, length: number, totalBytes: number) => {
  buffer[length] = 0x80;
  const blocks = Math.ceil((length + 9) / 64);
  const end = blocks * 64;
  buffer.fill(0, length + 1, end - 8);
  const bits = totalBytes * 8;
  const high = Math.floor(bits / 0x100000000);
  const low = bits >>> 0;
  buffer[end - 8] = high >>> 24;
  buffer[end - 7] = (high >>> 16) & 0xff;
  buffer[end - 6] = (high >>> 8) & 0xff;
  buffer[end - 5] = high & 0xff;
  buffer[end - 4] = low >>> 24;
  buffer[end - 3] = (low >>> 16) & 0xff;
  buffer[end - 2] = (low >>> 8) & 0xff;
  buffer[end - 1] = low & 0xff;
  return blocks;
};

/** SHA-256（测试和单次计算用） */
export const sha256 = (data: Uint8Array): Uint8Array => {
  const state = new Uint32Array(INIT);
  const w = new Uint32Array(64);
  const full = Math.floor(data.length / 64);
  for (let i = 0; i < full; i++) compress(state, data, i * 64, w);
  const tail = new Uint8Array(128);
  tail.set(data.subarray(full * 64));
  const blocks = pad(tail, data.length - full * 64, data.length);
  for (let i = 0; i < blocks; i++) compress(state, tail, i * 64, w);
  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = state[i] >>> 24;
    out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    out[i * 4 + 3] = state[i] & 0xff;
  }
  return out;
};

/** 哈希结果（8 个 32 位字）开头有几个 0 比特 */
export const leadingZeroBits = (words: ArrayLike<number>) => {
  let bits = 0;
  for (let i = 0; i < words.length; i++) {
    const zeros = Math.clz32(words[i]);
    bits += zeros;
    if (zeros < 32) break;
  }
  return bits;
};

/**
 * 从 from 开始一个个试，找到第一个满足难度的 nonce；试到 to（不含）还没有返回 null
 */
export const solveChallenge = (
  challenge: string,
  difficulty: number,
  from = 0,
  to = Number.MAX_SAFE_INTEGER
): string | null => {
  const prefix = new TextEncoder().encode(challenge);
  const full = Math.floor(prefix.length / 64);
  const midstate = new Uint32Array(INIT);
  const w = new Uint32Array(64);
  for (let i = 0; i < full; i++) compress(midstate, prefix, i * 64, w);
  const tail = prefix.subarray(full * 64);
  // 剩下不到 64 字节 + 最多 16 位数字 + 结尾，两块放得下
  const buffer = new Uint8Array(128);
  buffer.set(tail);
  const state = new Uint32Array(8);
  for (let n = from; n < to; n++) {
    const digits = String(n);
    let length = tail.length;
    for (let i = 0; i < digits.length; i++) {
      buffer[length++] = digits.charCodeAt(i);
    }
    const blocks = pad(buffer, length, prefix.length + digits.length);
    state.set(midstate);
    compress(state, buffer, 0, w);
    if (blocks > 1) compress(state, buffer, 64, w);
    if (leadingZeroBits(state) >= difficulty) return digits;
  }
  return null;
};
