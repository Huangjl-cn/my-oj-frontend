/**
 * 颗粒：一张 200×200 的黑白噪点图（data URL），铺满一层、每帧挪一点位置，
 * 海（SeaScene）和潜入题海的过场（DiveTransition）共用，画面质感一样。画不了时返回空串。
 */
let grainUrl = "";

export const grainImage = () => {
  if (grainUrl) return grainUrl;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 200;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const data = ctx.createImageData(200, 200);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.random() < 0.5 ? 0 : 255;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    data.data[i + 3] = Math.random() * 34;
  }
  ctx.putImageData(data, 0, 0);
  grainUrl = canvas.toDataURL();
  return grainUrl;
};

/** 颗粒层每帧随机挪的位置（层比窗口四边各大 80px） */
export const grainOffset = () =>
  `translate(${Math.round(Math.random() * 80 - 40)}px, ${Math.round(
    Math.random() * 80 - 40
  )}px)`;
