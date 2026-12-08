/// <reference lib="webworker" />
/**
 * 在后台线程里算人机校验的答案（pow.ts），页面不卡。收 { challenge, difficulty }，回 { nonce }
 */
import { solveChallenge } from "@/services/pow";

self.onmessage = (
  event: MessageEvent<{ challenge: string; difficulty: number }>
) => {
  const { challenge, difficulty } = event.data;
  self.postMessage({ nonce: solveChallenge(challenge, difficulty) });
};
