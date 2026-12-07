import {
  onRealtime,
  realtimeStatus,
  setEventSourceFactory,
  start,
  stop,
} from "@/composables/useRealtime";
import { parseEventData, retryDelay } from "@/services/realtime";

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

  fire(name: string, data: string) {
    this.listeners
      .get(name)
      ?.forEach((listener) => listener({ data } as MessageEvent));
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

  it("waits 2s, 4s, 8s… up to a minute", () => {
    expect([0, 1, 2, 5, 10].map(retryDelay)).toEqual([
      2_000, 4_000, 8_000, 60_000, 60_000,
    ]);
  });
});
