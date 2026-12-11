import {
  AVATAR_MAX_BYTES,
  AVATAR_SIZE,
  AVATAR_SMALL_SIZE,
  MAX_ZOOM,
  cropRect,
  downscaleSteps,
  initialView,
  moveView,
  renderAvatar,
  zoomOf,
  zoomView,
} from "@/services/avatarCrop";

vi.mock("../../generated", () => ({
  ImageControllerService: {},
  SystemSettingControllerService: {},
}));

const FRAME = 200;
const WIDE = { width: 1000, height: 500 };

describe("avatar crop", () => {
  it("starts with the picture filling the frame, centred", () => {
    const view = initialView(WIDE, FRAME);

    expect(view.scale).toBeCloseTo(0.4);
    expect(view.x).toBeCloseTo(-100);
    expect(view.y).toBeCloseTo(0);
    expect(zoomOf(view, WIDE, FRAME)).toBeCloseTo(1);
    // 框里是正中间那一块正方形
    const rect = cropRect(view, FRAME);
    expect(rect.x).toBeCloseTo(250);
    expect(rect.y).toBeCloseTo(0);
    expect(rect.size).toBeCloseTo(500);
  });

  it("never drags the picture out of the frame", () => {
    const view = initialView(WIDE, FRAME);

    expect(moveView(view, 50, 0, WIDE, FRAME).x).toBeCloseTo(-50);
    expect(moveView(view, 500, 0, WIDE, FRAME).x).toBeCloseTo(0);
    expect(moveView(view, -1000, 0, WIDE, FRAME).x).toBeCloseTo(-200);
    // 竖着已经刚好铺满，拖不动
    expect(moveView(view, 0, 80, WIDE, FRAME).y).toBeCloseTo(0);
  });

  it("zooms around the middle of the frame", () => {
    const zoomed = zoomView(initialView(WIDE, FRAME), 2, WIDE, FRAME);

    expect(zoomOf(zoomed, WIDE, FRAME)).toBeCloseTo(2);
    const rect = cropRect(zoomed, FRAME);
    expect(rect.x).toBeCloseTo(375);
    expect(rect.y).toBeCloseTo(125);
    expect(rect.size).toBeCloseTo(250);
  });

  it("keeps the zoom between filling the frame and the limit", () => {
    const view = initialView(WIDE, FRAME);

    expect(zoomOf(zoomView(view, 10, WIDE, FRAME), WIDE, FRAME)).toBeCloseTo(
      MAX_ZOOM
    );
    expect(zoomOf(zoomView(view, 0.2, WIDE, FRAME), WIDE, FRAME)).toBeCloseTo(
      1
    );
  });

  it("stays filled when zooming out from a corner", () => {
    const corner = moveView(
      zoomView(initialView(WIDE, FRAME), 3, WIDE, FRAME),
      -5000,
      -5000,
      WIDE,
      FRAME
    );
    const back = zoomView(corner, 1, WIDE, FRAME);
    const rect = cropRect(back, FRAME);

    expect(rect.x + rect.size).toBeLessThanOrEqual(WIDE.width + 1e-6);
    expect(rect.y + rect.size).toBeLessThanOrEqual(WIDE.height + 1e-6);
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y).toBeGreaterThanOrEqual(0);
  });

  it("shrinks big pictures by halves before the last step", () => {
    expect(AVATAR_SIZE).toBe(512);
    expect(downscaleSteps(4000)).toEqual([2000, 1000, AVATAR_SIZE]);
    expect(downscaleSteps(1100)).toEqual([550, AVATAR_SIZE]);
    expect(downscaleSteps(600)).toEqual([AVATAR_SIZE]);
    expect(downscaleSteps(100)).toEqual([AVATAR_SIZE]);
    expect(downscaleSteps(4000, 256)).toEqual([2000, 1000, 500, 256]);
  });
});

describe("avatar file", () => {
  /** 假的画布：WebP 编不编得了、编出来多大由参数定 */
  const fakeCanvas = (webp: boolean, bytesAt: (width: number) => number) => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
      function (this: HTMLCanvasElement, callback: BlobCallback, type) {
        const actual =
          webp && type === "image/webp" ? "image/webp" : "image/png";
        callback(
          new Blob([new Uint8Array(bytesAt(this.width))], { type: actual })
        );
      }
    );
  };

  const render = () => {
    const picture = document.createElement("canvas");
    return renderAvatar(picture, initialView(WIDE, FRAME), FRAME);
  };

  afterEach(() => vi.restoreAllMocks());

  it("is a 512 WebP when the browser can make one", async () => {
    const widths: number[] = [];
    fakeCanvas(true, (width) => {
      widths.push(width);
      return 40_000;
    });

    const file = await render();

    expect(file.type).toBe("image/webp");
    expect(file.name).toBe("avatar.webp");
    expect(widths).toEqual([AVATAR_SIZE]);
  });

  it("falls back to 256 when the PNG would be over the backend's limit", async () => {
    fakeCanvas(false, (width) =>
      width > AVATAR_SMALL_SIZE ? AVATAR_MAX_BYTES + 1 : 150_000
    );

    const file = await render();

    expect(file.type).toBe("image/png");
    expect(file.name).toBe("avatar.png");
    expect(file.size).toBe(150_000);
  });

  it("keeps 512 when the PNG fits", async () => {
    fakeCanvas(false, () => AVATAR_MAX_BYTES);

    const file = await render();

    expect(file.size).toBe(AVATAR_MAX_BYTES);
  });
});
