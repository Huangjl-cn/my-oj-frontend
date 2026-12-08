import { formatDateTime } from "@/utils/dateTime";
import { solveInBackground } from "@/services/powRunner";
import {
  AccountControllerService,
  type PasswordResetRequest,
  type UserLoginRequest,
  type UserRegisterRequest,
} from "../../generated";

/**
 * 账号：注册、登录、找回密码、绑定邮箱（后端规则见 docs/frontend/account.md）。
 * 发验证码、找回密码要先过「看不见的人机校验」：拿一道题，在后台线程里算出答案（pow.ts），一起带给后端；
 * 登录只有最近输错太多次（后端回 42800）才要，自动算完再登一次
 */

/** 后端：最近输错太多次，登录要先过人机校验 */
export const CHALLENGE_REQUIRED = 42800;

/** 新注册的账号：4 到 20 位字母、数字、下划线（和后端一致） */
export const ACCOUNT_PATTERN = /^[A-Za-z0-9_]{4,20}$/;

export const PASSWORD_MIN = 8;

export const PASSWORD_MAX = 64;

export const NAME_MAX = 20;

/** 发验证码以后多少秒才能重发（和后端一致） */
export const CODE_COOLDOWN_SECONDS = 60;

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** 邮箱格式（只做基本检查，真假靠验证码） */
export const isEmail = (value: string) => {
  const email = value.trim();
  return (
    email.length <= 100 && EMAIL_PATTERN.test(email) && !email.includes("..")
  );
};

/** 新密码有什么问题；没问题返回空串 */
export const checkNewPassword = (password: string, check: string) => {
  if (password.length < PASSWORD_MIN) return `密码至少 ${PASSWORD_MIN} 位`;
  if (password.length > PASSWORD_MAX) return `密码最多 ${PASSWORD_MAX} 位`;
  if (password !== check) return "两次输入的密码不一样";
  return "";
};

export type RegisterForm = {
  userAccount: string;
  userName: string;
  email: string;
  emailCode: string;
  userPassword: string;
  checkPassword: string;
};

/** 注册表单第一个问题；都对返回空串 */
export const checkRegisterForm = (form: RegisterForm) => {
  if (!ACCOUNT_PATTERN.test(form.userAccount.trim())) {
    return "账号要 4 到 20 位，只能用字母、数字和下划线";
  }
  const name = form.userName.trim();
  if (!name) return "请填昵称";
  if (name.length > NAME_MAX) return `昵称最多 ${NAME_MAX} 个字`;
  if (!isEmail(form.email)) return "邮箱格式不对";
  if (!/^\d{6}$/.test(form.emailCode.trim())) return "请填邮箱里的 6 位验证码";
  return checkNewPassword(form.userPassword, form.checkPassword);
};

/** 个人中心「上次登录」：12-07 18:20 · 1.2.3.4；没有记录返回空串 */
export const formatLastLogin = (time?: string, ip?: string) => {
  if (!time) return "";
  const when = formatDateTime(time);
  return ip ? `${when} · ${ip}` : when;
};

type Result<T = unknown> = { code?: number; data?: T; message?: string };

const failure = (message: string): Result<never> => ({ code: -1, message });

export type ChallengePurpose = "email" | "login";

export type SolvedChallenge = { challenge: string; nonce: string };

/** 过一次人机校验：拿题、在后台算出答案。拿不到题返回 null */
export const passChallenge = async (
  purpose: ChallengePurpose
): Promise<SolvedChallenge | null> => {
  try {
    const res = await AccountControllerService.getChallenge(purpose);
    const challenge = res.data?.challenge;
    if (res.code !== 0 || !challenge) return null;
    const nonce = await solveInBackground(
      challenge,
      res.data?.difficulty ?? 18
    );
    return nonce ? { challenge, nonce } : null;
  } catch {
    return null;
  }
};

const CHALLENGE_FAILED = "验证没加载出来，稍后再试";

/** 发邮箱验证码：register 注册，bind 绑定或更换邮箱（要登录） */
export const sendEmailCode = async (
  purpose: "register" | "bind",
  email: string
): Promise<Result> => {
  const solved = await passChallenge("email");
  if (!solved) return failure(CHALLENGE_FAILED);
  return AccountControllerService.sendEmailCode({
    purpose,
    email: email.trim(),
    ...solved,
  });
};

/** 忘记密码：验证码发到绑定的邮箱，data.email 是打了码的地址 */
export const forgotPassword = async (
  account: string
): Promise<Result<{ email?: string }>> => {
  const solved = await passChallenge("email");
  if (!solved) return failure(CHALLENGE_FAILED);
  return AccountControllerService.forgotPassword({
    account: account.trim(),
    ...solved,
  });
};

export const resetPassword = (request: PasswordResetRequest) =>
  AccountControllerService.resetPassword({
    ...request,
    account: request.account?.trim(),
    code: request.code?.trim(),
  });

export const register = (form: RegisterForm) =>
  AccountControllerService.userRegister({
    userAccount: form.userAccount.trim(),
    userName: form.userName.trim(),
    email: form.email.trim(),
    emailCode: form.emailCode.trim(),
    userPassword: form.userPassword,
    checkPassword: form.checkPassword,
  } as UserRegisterRequest);

/**
 * 登录。后端说要人机校验（最近输错太多次）就算一道再登一次；onChallenge 让页面显示「验证中」
 */
export const login = async (
  request: UserLoginRequest,
  onChallenge?: () => void
): Promise<Result> => {
  const first = await AccountControllerService.userLogin(request);
  if (first.code !== CHALLENGE_REQUIRED) return first;
  onChallenge?.();
  const solved = await passChallenge("login");
  if (!solved) return failure(CHALLENGE_FAILED);
  return AccountControllerService.userLogin({ ...request, ...solved });
};

export const bindEmail = (email: string, code: string, password: string) =>
  AccountControllerService.bindEmail({
    email: email.trim(),
    code: code.trim(),
    password,
  });

export const resetPasswordByAdmin = (userId: number) =>
  AccountControllerService.resetPasswordByAdmin({ userId });
