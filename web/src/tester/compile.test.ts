import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Compilers } from "./compile";
import type { Seal } from "./seal";

const BYTES = new Uint8Array([0]);
let started = 0, alive = 0, most = 0;
/** A compiler that answers by the text of the main file. */
const startSeal = (async () => {
  started++;
  let stop = (_: Error) => {};
  const stopped = new Promise<never>((_, reject) => (stop = reject));
  stopped.catch(() => {});
  return {
    compile: (request: string) => {
      const { files: [{ text }] } = JSON.parse(request);
      most = Math.max(most, ++alive);
      const work = text === "hang" ? new Promise<never>(() => {}) : text === "die" ? Promise.reject(new Error("dead")) : new Promise((r) => setTimeout(() => r(BYTES), 100));
      return Promise.race([work, stopped]).finally(() => alive--);
    },
    end: () => stop(new Error("ended")),
  } as unknown as Seal;
}) as unknown as typeof Seal.start;
const ask = (c: Compilers, text: string) => c.compile([{ path: "a.c", text }], "a.c");

beforeEach(() => { vi.useFakeTimers(); started = alive = most = 0; });
afterEach(() => void vi.useRealTimers());

test("two compilers serve everyone, and stay for the next", async () => {
  const c = new Compilers(startSeal);
  const all = Promise.all(["", "", "", "", ""].map((t) => ask(c, t)));
  await vi.advanceTimersByTimeAsync(1000);
  expect(await all).toEqual(Array(5).fill(BYTES));
  expect([started, most]).toEqual([2, 2]);
});

test("a program that breaks or blocks the compiler is not blamed, and the next one gets a new compiler", async () => {
  const c = new Compilers(startSeal, 1);
  const all = Promise.all(["die", "hang", ""].map((t) => ask(c, t)));
  await vi.advanceTimersByTimeAsync(61_000);
  expect(await all).toMatchObject([{ status: "unsupported" }, { status: "unsupported", detail: "more than the compiler can do in a minute" }, BYTES]);
  expect(started).toBe(3);
});

test("stopping ends those that work and those that wait", async () => {
  const c = new Compilers(startSeal, 1);
  const all = Promise.allSettled(["hang", "", ""].map((t) => ask(c, t)));
  await vi.advanceTimersByTimeAsync(10);
  c.end();
  await vi.advanceTimersByTimeAsync(10);
  expect((await all).map((r) => r.status)).toEqual(["rejected", "rejected", "rejected"]);
  await expect(ask(c, "")).rejects.toThrow();
});

test("a compiler that can't be started is tried once more, then it is said", async () => {
  let tries = 0;
  const c = new Compilers((async () => { tries++; throw new Error("no"); }) as never, 1);
  await expect(Promise.all([ask(c, ""), ask(c, "")])).rejects.toThrow("no");
  await vi.advanceTimersByTimeAsync(10);
  expect(tries).toBeGreaterThanOrEqual(2);
});
