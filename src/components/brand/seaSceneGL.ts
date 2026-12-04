/**
 * 海的 WebGL2 画法：天空和海在 GPU 上算（每个点沿视线找第一次落到海面以下的地方），
 * 鸭鸭、流星、鸟画在上面一层透明的 2D 画布上。浪、着色、雾的参数和 seaScene.ts 的 CPU 画法一样；
 * 不支持 WebGL2 时 SeaScene.vue 退回 CPU 画法。
 */
import {
  AMAX,
  buildLuminanceLut,
  CAM,
  celestialPosition,
  DuckBox,
  FOGZ,
  HORIZON,
  NW,
  paintDuck,
  sceneScale,
  ScenePalette,
  SHADE,
  WAVES,
  wavePhases,
} from "@/components/brand/seaScene";

/** 浪最低能低到多少（正数）：每道浪最低是 a·1.6·(e⁻² − 0.466) */
const AMIN = 0.53 * WAVES.reduce((sum, q) => sum + q.a, 0);
/** 每个点沿视线最多试几步，找到后再二分 6 次 */
const STEPS = 48;

const num = (value: number) => value.toFixed(6);

const VERTEX = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uHy;
uniform float uF;
uniform float uDark;
uniform float uSky;
uniform float uTime;
uniform float uZmax;
uniform vec3 uMoon;
uniform vec3 uLo;
uniform vec3 uHi;
uniform vec4 uWave[${NW}];
out vec4 outColor;

const float CAM = ${num(CAM)};
const float AMAX = ${num(AMAX)};
const float AMIN = ${num(AMIN)};
const float FOGZ = ${num(FOGZ)};
const vec3 SHADE_DARK = vec3(${SHADE.dark.map(num).join(", ")});
const vec3 SHADE_LIGHT = vec3(${SHADE.light.map(num).join(", ")});

float sm(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float skyLum(float e) {
  return uDark > 0.5 ? uSky + 0.24 * exp(-e / 0.07) : uSky + (1.0 - uSky) * exp(-e / 0.05);
}

// 整数哈希（iq）：按点的坐标给出 0..1 的随机数；seed 不同就是另一串随机数。
// 不要用 fract(p * 常数) 那种：坐标是整数时会每隔几十个点重复一次，星星排成行
float hash(vec2 p, uint seed) {
  uvec2 x = uvec2(ivec2(p) + 8192) ^ uvec2(seed * 2654435761u, seed * 40503u);
  uvec2 q = 1103515245u * ((x >> 1u) ^ x.yx);
  uint n = 1103515245u * (q.x ^ (q.y >> 3u));
  return float(n) * (1.0 / 4294967295.0);
}

// 星星：每个点按自己的坐标定有没有星、多亮、闪不闪；4% 是大星，亮时十字形
float starAt(vec2 cell) {
  if (cell.y >= uHy - 4.0 || cell.y >= uSize.y * 0.58) return 0.0;
  if (hash(cell, 1u) < 1.0 - 0.0012) return 0.0;
  if (distance(cell, uMoon.xy) < uMoon.z * 2.4) return 0.0;
  float bright = 0.35 + 0.5 * hash(cell, 2u);
  float phase = hash(cell, 3u) * 6.2831853;
  float speed = 0.5 + 2.0 * hash(cell, 4u);
  if (hash(cell, 5u) >= 0.6 && sin(uTime * speed + phase) < -0.3) return 0.0;
  return bright;
}

float bigStar(vec2 cell) {
  float s = starAt(cell);
  if (s == 0.0 || hash(cell, 6u) >= 0.04) return 0.0;
  float speed = 0.5 + 2.0 * hash(cell, 4u);
  float phase = hash(cell, 3u) * 6.2831853;
  return sin(uTime * speed * 0.7 + phase) > 0.0 ? s * 0.55 : 0.0;
}

// 浪高（.x）和对 x、z 的导数（.y、.z）；一个周期在屏幕上不到几个点的浪淡掉，免得远处闪成一片
vec3 seaAt(float x, float z) {
  vec3 r = vec3(0.0);
  for (int i = 0; i < ${NW}; i++) {
    vec4 q = uWave[i];
    float perCol = q.x * z / uF;
    float perRow = q.y * z * z / (uF * CAM);
    float period = 6.28318530718 / max(1e-6, length(vec2(perCol, perRow)));
    float amp = q.z * sm(3.0, 7.0, period);
    if (amp <= 0.0) continue;
    float ph = q.x * x + q.y * z + q.w;
    float e = exp(sin(ph) - 1.0);
    r.x += amp * (e - 0.466);
    float d = amp * cos(ph) * e;
    r.y += d * q.x;
    r.z += d * q.y;
  }
  return r;
}

void main() {
  // 坐标原点放到左上角，和 2D 画法一致
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  bool dark = uDark > 0.5;
  float lum;
  if (px.y < uHy) {
    lum = skyLum((uHy - px.y) / uF);
    float dist = distance(px, uMoon.xy);
    if (dark) {
      vec2 d = px - uMoon.xy;
      float disc = sm(uMoon.z + 0.8, uMoon.z - 0.8, dist);
      float face = 0.82 + 0.18 * sm(-uMoon.z, uMoon.z, d.x * 0.6 + d.y * 0.8);
      float glow = 0.2 * exp(-max(0.0, dist - uMoon.z) / (uMoon.z * 0.9));
      lum = lum + glow + (face - lum - glow) * disc;
      vec2 cell = floor(px);
      lum = max(lum, starAt(cell));
      lum = max(lum, max(max(bigStar(cell + vec2(1.0, 0.0)), bigStar(cell - vec2(1.0, 0.0))),
                         max(bigStar(cell + vec2(0.0, 1.0)), bigStar(cell - vec2(0.0, 1.0)))));
    } else {
      float r = uMoon.z * 0.8;
      float disc = sm(r + 1.0, r - 1.0, dist);
      float glow = 0.055 * exp(-max(0.0, dist - r) / (r * 1.1)) + 0.045 * exp(-dist / (r * 4.5));
      float v = min(1.0, lum + glow);
      lum = v + (1.0 - v) * disc;
    }
  } else {
    float haze = dark ? uSky + 0.2 : 0.9;
    float dy = max((px.y - uHy) / uF, 1e-5);
    float sx = (px.x - uSize.x * 0.5) / uF;
    // 视线高过最高的浪尖之前不可能碰到海面，低过最低的浪谷之后一定已经碰到
    float zNear = (CAM - AMAX) / dy;
    float zFar = min((CAM + AMIN) / dy, uZmax);
    if (zNear >= uZmax) {
      lum = haze;
    } else {
      float zPrev = zNear;
      float zHit = zFar;
      for (int s = 1; s <= ${STEPS}; s++) {
        float z = zNear + (zFar - zNear) * float(s) / ${num(STEPS)};
        if (CAM - dy * z <= seaAt(sx * z, z).x) {
          float a = zPrev;
          float b = z;
          for (int k = 0; k < 6; k++) {
            float m = 0.5 * (a + b);
            if (CAM - dy * m <= seaAt(sx * m, m).x) b = m; else a = m;
          }
          zHit = b;
          break;
        }
        zPrev = z;
      }
      vec3 h = seaAt(sx * zHit, zHit);
      vec3 V = normalize(vec3(-sx * zHit, CAM - h.x, -zHit));
      vec3 N = normalize(vec3(-h.y, 1.0, -h.z));
      float ndv = max(0.0, dot(N, V));
      vec3 R = 2.0 * ndv * N - V;
      float o = 1.0 - ndv;
      float fresnel = 0.02 + 0.98 * o * o * o * o * o;
      vec3 L = normalize(vec3((uMoon.x - uSize.x * 0.5) / uF, (uHy - uMoon.y) / uF, 1.0));
      float rl = max(0.0, dot(R, L));
      // 倒影：远处（掠射）亮，近处弱，免得镜头前亮成几团
      float glint = rl < 0.85 ? 0.0 : (0.3 + 0.7 * fresnel) *
        (dark ? 1.1 * pow(rl, 500.0) + 0.12 * pow(rl, 24.0) : 0.8 * pow(rl, 300.0) + 0.14 * pow(rl, 20.0));
      vec3 shade = dark ? SHADE_DARK : SHADE_LIGHT;
      float lit = sm(-0.25, 0.35, N.z);
      float crest = sm(0.2, 0.75, h.x / AMAX);
      float body = shade.x + shade.y * lit + shade.z * crest;
      lum = body + (skyLum(max(0.0, R.y)) - body) * fresnel + glint;
      float fog = 1.0 - exp(-pow(zHit / FOGZ, 1.5));
      lum += (haze - lum) * fog;
    }
  }
  outColor = vec4(mix(uLo, uHi, clamp(lum, 0.0, 1.0)), 1.0);
}
`;

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("createShader failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || "shader compile failed");
  }
  return shader;
};

export class SeaRendererGL {
  private readonly gl: WebGL2RenderingContext;
  private readonly overlay: CanvasRenderingContext2D;
  private program: WebGLProgram | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private lost = false;
  private scale = 2;
  private cssHeight = 0;
  private W = 0;
  private H = 0;
  private hy = 0;
  private F = 0;
  private textTop = 0;
  private dark = true;
  private sky = 0.08;
  private lo: [number, number, number] = [0, 0, 0];
  private hi: [number, number, number] = [1, 1, 1];
  private line = "#ededef";
  private lut = buildLuminanceLut([9, 9, 11], [237, 237, 239]);
  private readonly phases = new Float32Array(NW);
  private readonly waveData = new Float32Array(NW * 4);
  // 鸭鸭先叠在这两张表里（预乘的亮度、不透明度），最后只把涂到的那一块写进上层画布
  private duckLum = new Float32Array(0);
  private duckAlpha = new Float32Array(0);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly overlayCanvas: HTMLCanvasElement
  ) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) throw new Error("webgl2 not available");
    const overlay = overlayCanvas.getContext("2d");
    if (!overlay) throw new Error("canvas 2d not available");
    this.gl = gl;
    this.overlay = overlay;
    this.init();
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  private onLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
  };

  private onRestored = () => {
    this.init();
    this.lost = false;
  };

  private init() {
    const { gl } = this;
    const program = gl.createProgram();
    if (!program) throw new Error("createProgram failed");
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "program link failed");
    }
    gl.useProgram(program);
    // 一个盖住整个画布的大三角形
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW
    );
    const position = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    this.uniforms = Object.fromEntries(
      [
        "uSize",
        "uHy",
        "uF",
        "uDark",
        "uSky",
        "uTime",
        "uZmax",
        "uMoon",
        "uLo",
        "uHi",
        "uWave",
      ].map((name) => [name, gl.getUniformLocation(program, name)])
    );
    this.program = program;
  }

  setPalette(palette: ScenePalette, dark: boolean) {
    const { lo, hi, skyTop } = palette;
    this.lut = buildLuminanceLut(lo, hi);
    this.lo = lo.map((c) => c / 255) as [number, number, number];
    this.hi = hi.map((c) => c / 255) as [number, number, number];
    this.sky = hi[0] === lo[0] ? 0 : (skyTop[0] - lo[0]) / (hi[0] - lo[0]);
    this.line = palette.line;
    this.dark = dark;
  }

  setTextTop(cssTop: number) {
    this.textTop = cssTop / this.scale;
  }

  resize(cssWidth: number, cssHeight: number) {
    this.scale = sceneScale(cssWidth);
    this.cssHeight = cssHeight;
    this.W = Math.max(1, Math.ceil(cssWidth / this.scale));
    this.H = Math.max(1, Math.ceil(cssHeight / this.scale));
    this.hy = Math.round(this.H * HORIZON);
    this.F = this.H * 0.95;
    for (const canvas of [this.canvas, this.overlayCanvas]) {
      canvas.width = this.W;
      canvas.height = this.H;
      canvas.style.width = `${this.W * this.scale}px`;
      canvas.style.height = `${this.H * this.scale}px`;
    }
    this.gl.viewport(0, 0, this.W, this.H);
    this.duckLum = new Float32Array(this.W * this.H);
    this.duckAlpha = new Float32Array(this.W * this.H);
  }

  render(timeSeconds: number): DuckBox {
    const { gl, uniforms, W, H, dark } = this;
    wavePhases(timeSeconds, this.phases);
    const moon = celestialPosition(W, H, this.textTop);
    if (!this.lost && this.program) {
      for (let i = 0; i < NW; i++) {
        const q = WAVES[i];
        this.waveData.set([q.kx, q.kz, q.a * 1.6, this.phases[i]], i * 4);
      }
      gl.uniform2f(uniforms.uSize, W, H);
      gl.uniform1f(uniforms.uHy, this.hy);
      gl.uniform1f(uniforms.uF, this.F);
      gl.uniform1f(uniforms.uDark, dark ? 1 : 0);
      gl.uniform1f(uniforms.uSky, this.sky);
      gl.uniform1f(uniforms.uTime, timeSeconds % 3600);
      gl.uniform1f(uniforms.uZmax, 2.5 * AMAX * this.F);
      gl.uniform3f(uniforms.uMoon, moon.x, moon.y, moon.r);
      gl.uniform3fv(uniforms.uLo, this.lo);
      gl.uniform3fv(uniforms.uHi, this.hi);
      gl.uniform4fv(uniforms.uWave, this.waveData);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const duck = this.drawOverlay(timeSeconds);
    return duck;
  }

  /** 上层：鸭鸭（剪影、亮边、倒影、眼睛）、流星或鸟 */
  private drawOverlay(t: number): DuckBox {
    const { overlay: ctx, W, H, duckLum, duckAlpha } = this;
    ctx.clearRect(0, 0, W, H);
    let minX = W;
    let minY = H;
    let maxX = -1;
    let maxY = -1;
    const box = paintDuck(
      {
        W,
        H,
        F: this.F,
        hy: this.hy,
        seaH: H - this.hy,
        scale: this.scale,
        cssHeight: this.cssHeight,
        dark: this.dark,
        t,
        phases: this.phases,
      },
      (i, L, c) => {
        // 叠加（预乘）：新的盖在旧的上面
        duckLum[i] = L * c + duckLum[i] * (1 - c);
        duckAlpha[i] = c + duckAlpha[i] * (1 - c);
        const x = i % W;
        const y = (i - x) / W;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    );
    if (maxX >= minX && maxY >= minY) {
      const w = maxX - minX + 1;
      const h = maxY - minY + 1;
      const image = ctx.createImageData(w, h);
      const out = new Uint32Array(image.data.buffer);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (minY + y) * W + minX + x;
          const a = duckAlpha[i];
          if (a <= 0) continue;
          const v = Math.min(1, Math.max(0, duckLum[i] / a));
          const rgb = this.lut[(v * 1023) | 0] & 0x00ffffff;
          out[y * w + x] = (((Math.round(a * 255) & 255) << 24) | rgb) >>> 0;
          duckLum[i] = 0;
          duckAlpha[i] = 0;
        }
      }
      ctx.putImageData(image, minX, minY);
    }
    if (this.dark) this.drawShootingStar(t);
    else this.drawBirds(t);
    return box;
  }

  /** 流星：每 11 秒划过一次 */
  private drawShootingStar(t: number) {
    const { overlay: ctx, W, H } = this;
    const k = (t % 11) / 1.1;
    if (k >= 1) return;
    const x1 = W * (0.16 + 0.14 * k);
    const y1 = H * (0.07 + 0.09 * k);
    const gradient = ctx.createLinearGradient(x1, y1, x1 - 22, y1 - 14);
    gradient.addColorStop(0, this.line);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.strokeStyle = gradient;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.lineWidth = 0.8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - 22, y1 - 14);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /** 白天：几只远处的鸟 */
  private drawBirds(t: number) {
    const { overlay: ctx, W, H } = this;
    ctx.strokeStyle = this.line;
    ctx.lineWidth = 0.75;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < 3; i++) {
      const bx = ((t * (3.2 + i * 0.9) + i * 90 + W * 0.12) % (W + 60)) - 30;
      const by = H * (0.13 + i * 0.05) + Math.sin(t * 0.8 + i) * 2;
      const flap = Math.sin(t * 5 + i * 2) * 1.6;
      const span = 3.4 - i * 0.5;
      ctx.beginPath();
      ctx.moveTo(bx - span, by - flap);
      ctx.quadraticCurveTo(
        bx - span * 0.4,
        by - flap * 0.3 - 0.6,
        bx,
        by + 0.6
      );
      ctx.quadraticCurveTo(
        bx + span * 0.4,
        by - flap * 0.3 - 0.6,
        bx + span,
        by - flap
      );
      ctx.stroke();
    }
  }

  dispose() {
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
