import { afterEach, expect, test, vi } from "vitest";
import { Pool, STILL, workerCount } from "./pool";

test("uses the computer's cores but leaves one free, up to 8", () => {
  expect(workerCount(16)).toBe(8);
  expect(workerCount(4)).toBe(3);
  expect(workerCount(1)).toBe(1);
  expect(workerCount(8, 4)).toBe(3); // 4 GB of memory or less
  expect(workerCount(2, 2)).toBe(1);
});

/** A worker that answers "init", echoes other calls, and dies on "crash". */
class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  stopped = false;
  constructor() {
    FakeWorker.made.push(this);
  }
  postMessage({ id, op, args }: { id: number; op: string; args: unknown[] }) {
    queueMicrotask(() => {
      if (this.stopped || op === "hang") return;
      if (op === "crash") this.onerror?.({ message: "gone", preventDefault() {} });
      else if (op === "fail") this.onmessage?.({ data: { id, ok: false, error: "bad input" } });
      else this.onmessage?.({ data: { id, ok: true, value: args } });
    });
  }
  terminate() {
    this.stopped = true;
  }
}

afterEach(() => {
  FakeWorker.made = [];
  vi.unstubAllGlobals();
});

test("calls are answered, failures and crashes reject, and stop ends everything", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const steps: number[] = [];
  const pool = await Pool.start(3, (done) => steps.push(done));
  expect(pool.size).toBe(3);
  expect(steps).toEqual([1, 2, 3]);
  expect(await pool.call(0, "echo", ["x", 2])).toEqual(["x", 2]);
  await expect(pool.call(1, "fail", [])).rejects.toThrow("bad input");
  await expect(pool.call(2, "crash", [])).rejects.toThrow("gone");
  await expect(pool.call(2, "echo", [])).rejects.toThrow("gone"); // it stays dead
  const waiting = pool.call(0, "hang", []);
  pool.stop();
  await expect(waiting).rejects.toThrow("stopped");
  expect(FakeWorker.made.every((w) => w.stopped)).toBe(true);
});

test("the others start once the first has loaded, so that the engine is downloaded once", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const starting = Pool.start(4);
  expect(FakeWorker.made).toHaveLength(1);
  const pool = await starting;
  expect(FakeWorker.made).toHaveLength(4);
  pool.stop();
});

test("a crashed worker can be replaced", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const pool = await Pool.start(2);
  await expect(pool.call(1, "crash", [])).rejects.toThrow("gone");
  await pool.restart(1);
  expect(await pool.call(1, "echo", [1])).toEqual([1]);
  pool.stop();
});

test("a released pool keeps its first worker for the next pool", async () => {
  vi.stubGlobal("Worker", FakeWorker);
  const first = await Pool.start(3);
  first.release();
  expect(FakeWorker.made.map((w) => w.stopped)).toEqual([false, true, true]);
  const second = await Pool.start(2);
  expect(FakeWorker.made).toHaveLength(4); // one reused, one new
  second.stop();
});

test("an engine that fails to load is started again, carefully; only a second failure is reported", async () => {
  const inits: unknown[][] = [];
  const failing = (times: number, how: "answer" | "crash") => class extends FakeWorker {
    postMessage(message: { id: number; op: string; args: unknown[] }) {
      if (message.op !== "init") return super.postMessage(message);
      inits.push(message.args);
      if (inits.length > times) return super.postMessage(message);
      queueMicrotask(() => (how === "crash" ? this.onerror?.({ message: "cut short", preventDefault() {} })
        : this.onmessage?.({ data: { id: message.id, ok: false, error: "cut short" } })));
    }
  };
  for (const how of ["answer", "crash"] as const) {
    inits.length = 0;
    FakeWorker.made = [];
    vi.stubGlobal("Worker", failing(1, how));
    const pool = await Pool.start(1);
    expect(inits).toEqual([[false], [true]]);
    expect(FakeWorker.made.map((w) => w.stopped)).toEqual([true, false]);
    expect(await pool.call(0, "echo", ["x"])).toEqual(["x"]);
    pool.stop();
  }
  inits.length = 0;
  vi.stubGlobal("Worker", failing(2, "answer"));
  await expect(Pool.start(1)).rejects.toThrow("cut short");
  expect(inits).toHaveLength(2);
});

test("an engine that is stopped while it loads is not started again", async () => {
  class Silent extends FakeWorker { postMessage() {} }
  vi.stubGlobal("Worker", Silent);
  FakeWorker.made = [];
  const { warmUp } = await import("./pool");
  warmUp();
  const starting = Pool.start(1);
  FakeWorker.made[0].onmessage?.({ data: { id: 0, ok: true } });
  (await starting).stop();
  await new Promise((r) => setTimeout(r, 5));
  expect(FakeWorker.made).toHaveLength(1);
});

test("an engine that makes no progress is started again; one that is only slow is left alone", async () => {
  vi.useFakeTimers();
  try {
    const inits: unknown[][] = [];
    class Slow extends FakeWorker { // says nothing until it is told to
      postMessage(message: { id: number; op: string; args: unknown[] }) { inits.push(message.args); }
    }
    vi.stubGlobal("Worker", Slow);
    FakeWorker.made = [];
    const starting = Pool.start(1);
    for (let i = 0; i < 5; i++) {
      await vi.advanceTimersByTimeAsync(STILL - 1000);
      FakeWorker.made[0].onmessage?.({ data: { progress: true } });
    }
    expect(inits).toEqual([[false]]); // five times the limit, but something came each time
    await vi.advanceTimersByTimeAsync(STILL + 1);
    expect(inits).toEqual([[false], [true]]);
    expect(FakeWorker.made[0].stopped).toBe(true);
    FakeWorker.made[1].onmessage?.({ data: { id: 1, ok: true } });
    const pool = await starting;
    await vi.advanceTimersByTimeAsync(STILL * 3); // once it is ready, a long silence is only a long task
    expect(FakeWorker.made[1].stopped).toBe(false);
    pool.stop();

    FakeWorker.made = [];
    const never = Pool.start(1);
    const said = expect(never).rejects.toThrow("no progress");
    await vi.advanceTimersByTimeAsync(STILL * 2 + 10);
    await said;
  } finally {
    vi.useRealTimers();
  }
});
