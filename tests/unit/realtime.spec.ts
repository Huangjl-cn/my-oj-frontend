import {
  onRealtime,
  realtimeStatus,
  setEventSourceFactory,
  setRandom,
  start,
  stop,
} from "@/composables/useRealtime";
import {
  isResumed,
  parseEventData,
  retryDelay,
  streamUrl,
} from "@/services/realtime";

vi.mock("../../generated", () => ({ OpenAPI: { BASE: "/api" } }));

/** 只做测试要用到的：按事件名派发、readyState、close */
class FakeSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSED = 2;

  readyState = FakeSource.CONNECTING;
  closed = false;
  onerror: (() => void) | null = null;
  private listeners = new Map<string, Array<(event: MessageEvent) => void>>();

  constructor(readonly url: string) {}

  addEventListener(name: string, listener: (event: MessageEvent) => void) {
    const list = this.listeners.get(name) ?? [];
    list.push(listener);
    this.listeners.set(name, list);
  }

  close() {
    this.closed = true;
    this.readyState = FakeSource.CLOSED;
  }

  fire(name: string, data: string, lastEventId = "") {
    this.listeners
      .get(name)
      ?.forEach((listener) => listener({ data, lastEventId } as MessageEvent));
  }

  fail(closed: boolean) {
    this.readyState = closed ? FakeSource.CLOSED : FakeSource.CONNECTING;
    this.onerror?.();
  }
}

describe("realtime channel", () => {
  let sources: FakeSource[];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("EventSource", FakeSource);
    sources = [];
    // 重连等满上限、补拉推迟满 5 秒：时间好算
    setRandom(() => 1);
    setEventSourceFactory((url) => {
      const source = new FakeSource(url);
      sources.push(source);
      return source as unknown as EventSource;
    });
  });

  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("connects once and hands parsed events to subscribers", () => {
    const seen: unknown[] = [];
    const off = onRealtime("message", (data) => seen.push(data));
    start();
    start();
    expect(sources).toHaveLength(1);
    expect(sources[0].url).toBe("/api/realtime/stream");

    sources[0].fire("ready", "ok");
    expect(realtimeStatus.value).toBe("open");
    sources[0].fire("message", '{"id":"7","content":"你好"}');
    expect(seen).toEqual([{ id: "7", content: "你好" }]);

    off();
    sources[0].fire("message", '{"id":"8"}');
    expect(seen).toHaveLength(1);
  });

  it("lets the browser retry by itself while connecting", () => {
    start();
    sources[0].fail(false);
    vi.advanceTimersByTime(60_000);
    expect(sources).toHaveLength(1);
    expect(realtimeStatus.value).toBe("connecting");
  });

  it("reconnects with a growing delay after the connection is closed", () => {
    start();
    sources[0].fail(true);
    vi.advanceTimersByTime(1_999);
    expect(sources).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sources).toHaveLength(2);
    sources[1].fail(true);
    vi.advanceTimersByTime(3_999);
    expect(sources).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(sources).toHaveLength(3);
  });

  it("reconnects with the last event id it got", () => {
    start();
    sources[0].fire("ready", '{"resumed":false}', "b1-0");
    sources[0].fire("message", "{}", "b1-3");
    sources[0].fail(true);
    vi.advanceTimersByTime(2_000);
    expect(sources[1].url).toBe("/api/realtime/stream?lastEventId=b1-3");
  });

  it("passes the first ready on at once, skips a resumed one and spreads a missed one", () => {
    const ready = vi.fn();
    const off = onRealtime("ready", ready);
    start();
    sources[0].fire("ready", '{"resumed":false}', "b1-0");
    expect(ready).toHaveBeenCalledTimes(1);

    // 到时重连、一个事件都没漏：不用补拉
    sources[0].fail(true);
    vi.advanceTimersByTime(2_000);
    sources[1].fire("ready", '{"resumed":true}', "b1-0");
    vi.advanceTimersByTime(10_000);
    expect(ready).toHaveBeenCalledTimes(1);

    // 后端重启过：补拉，但推迟一会儿（这里随机数是 1，推迟满 5 秒）
    sources[1].fail(true);
    vi.advanceTimersByTime(2_000);
    sources[2].fire("ready", '{"resumed":false}', "b2-0");
    vi.advanceTimersByTime(4_999);
    expect(ready).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(ready).toHaveBeenCalledTimes(2);
    off();
  });

  it("drops a delayed ready when stopped", () => {
    const ready = vi.fn();
    const off = onRealtime("ready", ready);
    start();
    sources[0].fire("ready", "ok");
    sources[0].fail(true);
    vi.advanceTimersByTime(2_000);
    sources[1].fire("ready", "ok");
    stop();
    vi.advanceTimersByTime(10_000);
    expect(ready).toHaveBeenCalledTimes(1);
    off();
  });

  it("stops for good when the server says not logged in", () => {
    const denied = vi.fn();
    const off = onRealtime("denied", denied);
    start();
    sources[0].fire("denied", "40100");
    expect(denied).toHaveBeenCalledWith(40100);
    expect(sources[0].closed).toBe(true);
    vi.advanceTimersByTime(120_000);
    expect(sources).toHaveLength(1);
    off();
  });

  it("closes on stop", () => {
    start();
    stop();
    expect(sources[0].closed).toBe(true);
    expect(realtimeStatus.value).toBe("idle");
  });
});

describe("realtime helpers", () => {
  it("parses JSON and leaves plain text alone", () => {
    expect(parseEventData('{"a":1}')).toEqual({ a: 1 });
    expect(parseEventData("ok")).toBe("ok");
  });

  it("waits up to 2s, 4s, 8s… a minute, somewhere in the upper half", () => {
    const most = () => 1;
    const least = () => 0;
    expect([0, 1, 2, 5, 10].map((n) => retryDelay(n, most))).toEqual([
      2_000, 4_000, 8_000, 60_000, 60_000,
    ]);
    expect([0, 1, 2, 5, 10].map((n) => retryDelay(n, least))).toEqual([
      1_000, 2_000, 4_000, 30_000, 30_000,
    ]);
  });

  it("knows a resumed ready and builds the reconnect address", () => {
    expect(isResumed({ resumed: true })).toBe(true);
    expect(isResumed({ resumed: false })).toBe(false);
    expect(isResumed("ok")).toBe(false);
    expect(streamUrl("/api", "")).toBe("/api/realtime/stream");
    expect(streamUrl("/api", "a b-1")).toBe(
      "/api/realtime/stream?lastEventId=a%20b-1"
    );
  });
});
