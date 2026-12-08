import { createHash } from "node:crypto";

import {
  ACCOUNT_RATE_LIMITED,
  checkNewPassword,
  checkRegisterForm,
  checkRegisterStep,
  CHALLENGE_REQUIRED,
  formatLastLogin,
  isEmail,
  login,
  RegisterForm,
  register,
  registerStepOf,
  resetPassword,
  sendEmailCode,
} from "@/services/account";
import { leadingZeroBits, sha256, solveChallenge } from "@/services/pow";

const mocks = vi.hoisted(() => ({
  getChallenge: vi.fn(),
  userLogin: vi.fn(),
  sendEmailCode: vi.fn(),
  userRegister: vi.fn(),
  resetPassword: vi.fn(),
  solve: vi.fn(),
}));

vi.mock("../../generated", () => ({
  AccountControllerService: {
    getChallenge: mocks.getChallenge,
    userLogin: mocks.userLogin,
    sendEmailCode: mocks.sendEmailCode,
    userRegister: mocks.userRegister,
    resetPassword: mocks.resetPassword,
  },
}));

vi.mock("@/services/powRunner", () => ({
  solveInBackground: mocks.solve,
}));

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
const nodeSha = (text: string) => createHash("sha256").update(text).digest();
const zeroBits = (bytes: Uint8Array) => {
  let bits = 0;
  for (const byte of bytes) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    bits += Math.clz32(byte) - 24;
    break;
  }
  return bits;
};

describe("人机校验：SHA-256", () => {
  it("和标准结果一致", () => {
    const encode = (text: string) => new TextEncoder().encode(text);
    expect(hex(sha256(encode("")))).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    expect(hex(sha256(encode("abc")))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("各种长度（跨块、刚好一块、补位放不下）都和 Node 的一样", () => {
    const texts = [1, 55, 56, 63, 64, 65, 119, 120, 128, 200].map((length) =>
      "a".repeat(length)
    );
    texts.push("在题海里，慢慢游。".repeat(9));
    for (const text of texts) {
      expect(hex(sha256(new TextEncoder().encode(text)))).toBe(
        nodeSha(text).toString("hex")
      );
    }
  });

  it("数开头的 0 比特", () => {
    expect(leadingZeroBits([0x80000000])).toBe(0);
    expect(leadingZeroBits([0x0fffffff])).toBe(4);
    expect(leadingZeroBits([0, 0x00ffffff])).toBe(40);
  });
});

describe("人机校验：找答案", () => {
  // 和后端出的题差不多长（80 多个字符），也试几个正好卡在块边界上的长度
  const challenges = [
    "v1.email.18.1733650000.AbCdEfGhIjKlMnOp.signature-signature-signature-signature-xx",
    "x".repeat(50),
    "y".repeat(64),
    "z".repeat(118),
  ];

  it.each(challenges)("找到的是第一个满足难度的数：%s", (challenge) => {
    const difficulty = 8;
    const nonce = solveChallenge(challenge, difficulty);
    expect(nonce).not.toBeNull();
    expect(zeroBits(nodeSha(challenge + nonce))).toBeGreaterThanOrEqual(
      difficulty
    );
    let first = 0;
    while (zeroBits(nodeSha(challenge + first)) < difficulty) first++;
    expect(nonce).toBe(String(first));
  });

  it("范围里没有就返回 null", () => {
    expect(solveChallenge("abc", 30, 0, 10)).toBeNull();
  });
});

describe("账号：表单检查", () => {
  const form = (patch: Partial<RegisterForm> = {}): RegisterForm => ({
    email: "alice@qq.com",
    userAccount: "alice_01",
    userPassword: "password-1",
    emailCode: "123456",
    ...patch,
  });

  it("邮箱格式", () => {
    expect(isEmail(" Alice@QQ.com ")).toBe(true);
    expect(isEmail("alice")).toBe(false);
    expect(isEmail("alice@qq")).toBe(false);
    expect(isEmail("a..b@qq.com")).toBe(false);
  });

  it("新密码：只查长度，不用输两遍", () => {
    expect(checkNewPassword("1234567")).toBe("密码至少 8 位");
    expect(checkNewPassword("x".repeat(65))).toBe("密码最多 64 位");
    expect(checkNewPassword("password-1")).toBe("");
  });

  it("注册第一步：按从上到下的顺序报第一个问题，不管验证码", () => {
    expect(checkRegisterStep(form({ emailCode: "" }))).toBe("");
    expect(checkRegisterStep(form({ email: "x", userAccount: "ab" }))).toBe(
      "邮箱格式不对"
    );
    expect(checkRegisterStep(form({ userAccount: "ab" }))).toContain(
      "4 到 20 位"
    );
    expect(checkRegisterStep(form({ userAccount: "小明小明" }))).toContain(
      "字母、数字和下划线"
    );
    expect(checkRegisterStep(form({ userPassword: "short" }))).toBe(
      "密码至少 8 位"
    );
  });

  it("注册第二步：再查验证码", () => {
    expect(checkRegisterForm(form())).toBe("");
    expect(checkRegisterForm(form({ emailCode: "12345" }))).toBe(
      "请填邮箱里的 6 位验证码"
    );
    expect(checkRegisterForm(form({ userAccount: "ab" }))).toContain(
      "4 到 20 位"
    );
  });

  it("注册没成功：账号、邮箱、密码的问题回第一步，验证码和限频留在第二步", () => {
    expect(registerStepOf({ code: 40000, message: "账号已被使用" })).toBe(1);
    expect(
      registerStepOf({ code: 40000, message: "这个邮箱已经绑定了别的账号" })
    ).toBe(1);
    expect(registerStepOf({ code: 40000, message: "验证码不对" })).toBe(2);
    expect(
      registerStepOf({ code: 40000, message: "验证码已失效，请重新获取" })
    ).toBe(2);
    expect(
      registerStepOf({
        code: ACCOUNT_RATE_LIMITED,
        message: "这个网络今天注册的账号太多了，明天再试",
      })
    ).toBe(2);
    expect(registerStepOf({ code: 50000 })).toBe(2);
  });

  it("上次登录", () => {
    expect(formatLastLogin(undefined, "1.2.3.4")).toBe("");
    expect(formatLastLogin("2026-12-07T10:20:00", "1.2.3.4")).toBe(
      "2026-12-07 10:20 · 1.2.3.4"
    );
    expect(formatLastLogin("2026-12-07T10:20:00")).toBe("2026-12-07 10:20");
  });
});

describe("账号：要验证时自动算一次", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getChallenge.mockResolvedValue({
      code: 0,
      data: { challenge: "c", difficulty: 1 },
    });
    mocks.solve.mockResolvedValue("42");
  });

  it("平时直接登录，不算题", async () => {
    mocks.userLogin.mockResolvedValue({ code: 0 });
    const onChallenge = vi.fn();
    const res = await login(
      { userAccount: "a", userPassword: "b" },
      onChallenge
    );
    expect(res.code).toBe(0);
    expect(mocks.userLogin).toHaveBeenCalledTimes(1);
    expect(mocks.getChallenge).not.toHaveBeenCalled();
    expect(onChallenge).not.toHaveBeenCalled();
  });

  it("后端要验证：算一道登录题，带上再登一次", async () => {
    mocks.userLogin
      .mockResolvedValueOnce({
        code: CHALLENGE_REQUIRED,
        message: "先完成验证",
      })
      .mockResolvedValueOnce({ code: 0 });
    const onChallenge = vi.fn();
    const res = await login(
      { userAccount: "a", userPassword: "b" },
      onChallenge
    );
    expect(res.code).toBe(0);
    expect(onChallenge).toHaveBeenCalledTimes(1);
    expect(mocks.getChallenge).toHaveBeenCalledWith("login");
    expect(mocks.solve).toHaveBeenCalledWith("c", 1);
    expect(mocks.userLogin).toHaveBeenLastCalledWith({
      userAccount: "a",
      userPassword: "b",
      challenge: "c",
      nonce: "42",
    });
  });

  it("发验证码带着算好的答案；题拿不到就不发", async () => {
    mocks.sendEmailCode.mockResolvedValue({ code: 0 });
    await sendEmailCode("register", " a@qq.com ");
    expect(mocks.getChallenge).toHaveBeenCalledWith("email");
    expect(mocks.sendEmailCode).toHaveBeenCalledWith({
      purpose: "register",
      email: "a@qq.com",
      challenge: "c",
      nonce: "42",
    });

    mocks.sendEmailCode.mockClear();
    mocks.getChallenge.mockResolvedValue({ code: 50000, message: "x" });
    const res = await sendEmailCode("register", "a@qq.com");
    expect(res.code).toBe(-1);
    expect(res.message).toBe("验证没加载出来，稍后再试");
    expect(mocks.sendEmailCode).not.toHaveBeenCalled();
  });
});

describe("账号：不再输两遍密码，后端要的字段照样带上", () => {
  it("注册：昵称先用账号，确认密码就是密码", async () => {
    mocks.userRegister.mockResolvedValue({ code: 0 });
    await register({
      email: " a@qq.com ",
      userAccount: " alice_01 ",
      userPassword: "password-1",
      emailCode: " 123456 ",
    });
    expect(mocks.userRegister).toHaveBeenCalledWith({
      userAccount: "alice_01",
      userName: "alice_01",
      email: "a@qq.com",
      emailCode: "123456",
      userPassword: "password-1",
      checkPassword: "password-1",
    });
  });

  it("找回密码：确认密码就是新密码", async () => {
    mocks.resetPassword.mockResolvedValue({ code: 0 });
    await resetPassword({
      account: " alice_01 ",
      code: " 123456 ",
      newPassword: "password-2",
    });
    expect(mocks.resetPassword).toHaveBeenCalledWith({
      account: "alice_01",
      code: "123456",
      newPassword: "password-2",
      checkPassword: "password-2",
    });
  });
});
