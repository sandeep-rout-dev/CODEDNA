import { afterEach, expect, test, vi } from "vitest";
import { Pool, workerCount } from "./pool";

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
