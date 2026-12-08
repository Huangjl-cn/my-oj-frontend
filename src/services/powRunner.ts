import { solveChallenge } from "@/services/pow";
import PowWorker from "@/services/pow.worker?worker";

/**
 * 在后台线程里算人机校验的答案；浏览器不支持 Worker 或线程出错时退回主线程算（零点几秒，页面会顿一下）
 */
export const solveInBackground = (
  challenge: string,
  difficulty: number
): Promise<string> => {
  const onMainThread = () => solveChallenge(challenge, difficulty) ?? "";
  if (typeof Worker === "undefined") return Promise.resolve(onMainThread());
  return new Promise((resolve) => {
    const worker = new PowWorker();
    worker.onmessage = (event: MessageEvent<{ nonce?: string | null }>) => {
      worker.terminate();
      resolve(event.data?.nonce ?? onMainThread());
    };
    worker.onerror = () => {
      worker.terminate();
      resolve(onMainThread());
    };
    worker.postMessage({ challenge, difficulty });
  });
};
