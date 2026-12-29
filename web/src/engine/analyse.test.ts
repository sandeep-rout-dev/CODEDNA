import { expect, test, vi } from "vitest";
import { analyseClass, comparePair, EngineError, explainPair, type Progress } from "./analyse";
import type { Pool } from "./pool";
import { type ClassResult, pairKey, type PairSummary, type Submission } from "./types";

const people = (n: number): Submission[] =>
  Array.from({ length: n }, (_, i) => ({
    name: `s${i}`, files: [{ path: "a.py", text: "x = 1" }], submittedAt: null,
  }));

const pause = () => new Promise((r) => setTimeout(r, Math.random() * 3));

/** Behaves like web.py, with readable values in place of pickles. */
function fakePool(size: number, log: { ranges: [number, number][]; stopped: number; released: number },
                  crash = () => false) {
  const names: Record<number, number> = {};
  return {
    size,
    stop: () => void log.stopped++,
    release: () => void log.released++,
    async call(worker: number, op: string, args: any[]) {
      await pause();
      if (crash()) throw new Error("worker gone");
      if (op === "prepare_slice") return JSON.parse(args[0]).submissions.map((s: Submission) => s.name);
      if (op === "load") {
        names[worker] = args[0].flat().length;
        expect(args[0].flat()).toEqual(people(names[worker]).map((p) => p.name)); // class order
        return JSON.stringify({ pairs: (names[worker] * (names[worker] - 1)) / 2, method: "all pairs" });
      }
      if (op === "compare_range") {
        log.ranges.push([args[0], args[1]]);
        return [args[0], args[1]];
      }
      expect(op).toBe("finish");
      let at = 0;
      for (const [from, to] of args[0]) {
        expect(from).toBe(at); // ranges arrive in order
        at = to;
      }
      return JSON.stringify({ covered: at });
    },
  } as unknown as Pool;
}

const newLog = () => ({ ranges: [] as [number, number][], stopped: 0, released: 0 });

test("every pair is compared exactly once, and ranges are finished in order", async () => {
  const log = newLog();
  const steps: Progress[] = [];
  const result = await analyseClass(people(40), [], {
    onProgress: (p) => steps.push(p),
    signal: new AbortController().signal,
    startPool: async () => fakePool(5, log),
  });
  expect(result).toEqual({ covered: 780 });
  const seen = log.ranges.flatMap(([a, b]) => Array.from({ length: b - a }, (_, i) => a + i));
  expect(seen.sort((a, b) => a - b)).toEqual(Array.from({ length: 780 }, (_, i) => i));
  expect(steps.at(-1)).toEqual({ stage: "comparing", done: 780, total: 780 });
  expect(steps.some((s) => s.stage === "reading" && s.done === 40)).toBe(true);
  expect(log.released).toBe(1);
});

test("a class with no pairs still finishes", async () => {
  const result = await analyseClass(people(1), [], {
    onProgress() {}, signal: new AbortController().signal,
    startPool: async () => fakePool(3, newLog()),
  });
  expect(result).toEqual({ covered: 0 });
});

test("a crashed worker causes one retry with half the workers", async () => {
  const sizes: number[] = [];
  const log = newLog();
  await analyseClass(people(20), [], {
    onProgress() {}, signal: new AbortController().signal, workers: 8,
    startPool: async (size) => {
      sizes.push(size);
      return fakePool(size, log, () => sizes.length === 1);
    },
  });
  expect(sizes).toEqual([8, 4]);
  expect(log.stopped).toBe(1);
});

test("a second crash is reported in plain words", async () => {
  const run = analyseClass(people(20), [], {
    onProgress() {}, signal: new AbortController().signal,
    startPool: async (size) => fakePool(size, newLog(), () => true),
  });
  await expect(run).rejects.toThrow(EngineError);
  await expect(run).rejects.toThrow(/ran out of memory or stopped/);
});

test("a failed download is reported as a loading problem", async () => {
  const run = analyseClass(people(2), [], {
    onProgress() {}, signal: new AbortController().signal,
    startPool: async () => {
      throw new Error("404");
    },
  });
  await expect(run).rejects.toThrow(/could not be loaded/);
});

test("cancelling stops all workers and rejects with AbortError", async () => {
  const log = newLog();
  const stop = new AbortController();
  const run = analyseClass(people(40), [], {
    onProgress: (p) => p.stage === "comparing" && stop.abort(),
    signal: stop.signal,
    startPool: async () => fakePool(2, log),
  });
  await expect(run).rejects.toMatchObject({ name: "AbortError" });
  expect(log.stopped).toBe(1);
  expect(log.released).toBe(0);
});

const pair: PairSummary = { a: "s0", b: "s1", score: 0.5, standout: 0.1, percentile: 0.9, review: false };
const detail = { summary: "", reasons: [], regions: [], filesA: [], filesB: [] };

test("a stored detail does not start the engine", async () => {
  const start = vi.fn();
  const result = { details: { [pairKey("s0", "s1")]: detail } } as unknown as ClassResult;
  expect(await explainPair(result, pair, people(2), [], start)).toEqual(detail);
  expect(start).not.toHaveBeenCalled();
});

test("other pairs are explained from their own two submissions", async () => {
  let asked: any;
  const start = async () =>
    ({ call: async (_: number, op: string, [request]: string[]) => {
        expect(op).toBe("explain_pair");
        asked = JSON.parse(request);
        return JSON.stringify(detail);
      }, release() {}, stop() {} }) as unknown as Pool;
  const result = { details: {} } as ClassResult;
  expect(await explainPair(result, pair, people(3), [], start)).toEqual(detail);
  expect(asked).toEqual({ a: people(3)[0], b: people(3)[1], starter: [], percentile: 0.9, standout: 0.1 });
});

/** A pool whose worker dies on any slice holding one of `bad`, and stays dead until restarted. */
function poolWith(bad: string[], size: number) {
  const inner = fakePool(size, newLog()) as any;
  const dead = new Set<number>();
  return {
    ...inner,
    restart: async (worker: number) => void dead.delete(worker),
    async call(worker: number, op: string, args: any[]) {
      if (dead.has(worker)) throw new Error("already dead");
      if (op === "prepare_slice") {
        const names = JSON.parse(args[0]).submissions.map((s: Submission) => s.name);
        await pause();
        if (names.some((n: string) => bad.includes(n))) {
          dead.add(worker);
          throw new Error("Maximum call stack size exceeded");
        }
        return names;
      }
      if (op === "load") return JSON.stringify({ pairs: (args[0].flat().length * (args[0].flat().length - 1)) / 2 });
      if (op === "finish") return JSON.stringify({ failed: {}, covered: args[0].at(-1)[1] });
      return args;
    },
  } as unknown as Pool;
}

test("a submission that crashes the engine is skipped, by name, and the rest are compared", async () => {
  const result = await analyseClass(people(20), [], {
    onProgress() {}, signal: new AbortController().signal, workers: 4,
    startPool: async (size) => poolWith(["s7"], size),
  });
  expect(result).toEqual({ covered: 171, failed: { s7: "This submission could not be analysed" } });
});

test("when many submissions crash it, the engine is to blame, not the students", async () => {
  const run = analyseClass(people(20), [], {
    onProgress() {}, signal: new AbortController().signal, workers: 4,
    startPool: async (size) => poolWith(people(20).map((p) => p.name), size),
  });
  await expect(run).rejects.toThrow(/ran out of memory or stopped/);
});

test("a small class doesn't start more workers than it has submissions", async () => {
  const sizes: number[] = [];
  await analyseClass(people(3), [], {
    onProgress() {}, signal: new AbortController().signal, workers: 8,
    startPool: async (size) => (sizes.push(size), poolWith([], size)),
  });
  expect(sizes).toEqual([3]);
});

test("a submission that could not be read keeps its own reason", async () => {
  const [one, ...rest] = people(20);
  const result = await analyseClass([{ ...one, files: [], problem: "w.zip is damaged" }, ...rest], [], {
    onProgress() {}, signal: new AbortController().signal, workers: 1,
    startPool: async (size) => poolWith([], size),
  });
  expect(result.failed).toEqual({ s0: "w.zip is damaged" });
});

test("two programs are compared by the engine, with their signals", async () => {
  let asked: any;
  const found = { score: 0.8, signals: { structure: 0.9, tokens: 0.7, added: 0 }, detail, problems: {}, warnings: {} };
  const start = async () =>
    ({ call: async (_: number, op: string, [request]: string[]) => {
        expect(op).toBe("compare_pair");
        asked = JSON.parse(request);
        return JSON.stringify(found);
      }, release() {}, stop() {} }) as unknown as Pool;
  const [a, b] = people(2);
  expect(await comparePair(a, b, [], start)).toEqual(found);
  expect(asked).toEqual({ a, b, starter: [] });
});

test("an engine that fails while comparing two programs says so in words a person can read", async () => {
  const start = async () =>
    ({ call: async () => { throw new Error("RangeError"); }, release() {}, stop: vi.fn() }) as unknown as Pool;
  const [a, b] = people(2);
  await expect(comparePair(a, b, [], start)).rejects.toThrow(EngineError);
});

test("earlier classes are read with their own starter code, under names of their own, and compared after the class", async () => {
  const calls: [string, any[]][] = [];
  const reply: Record<string, (args: any[]) => unknown> = {
    prepare_slice: (args) => args[0], load: () => '{"pairs":3}', load_earlier: () => '{"pairs":6}',
    compare_range: (args) => args, compare_earlier: (args) => args, finish: () => '{"failed":{},"pairs":[]}',
    finish_earlier: () => JSON.stringify({ compared: 6, found: 1, details: {}, pairs: [{ a: "s0", b: "s0 (Lab, 2025)", score: 1 }] }),
  };
  const pool = { size: 2, stop() {}, release() {}, call: async (_: number, op: string, args: any[]) => (calls.push([op, args]), reply[op](args)) } as unknown as Pool;
  const mine = [{ path: "mine.py", text: "" }];
  const theirs = [{ path: "theirs.py", text: "" }];
  const steps: Progress[] = [];
  const old = { id: "old", title: "Lab, 2025", submissions: [...people(2), { name: "odd", files: [], submittedAt: null, problem: "damaged" }], starter: theirs };
  const result = await analyseClass(people(3), mine, { onProgress: (p) => steps.push(p), signal: new AbortController().signal, startPool: async () => pool, earlier: [old] });

  const read = calls.filter(([op]) => op === "prepare_slice").map(([, [request]]) => JSON.parse(request));
  expect(read.filter((r) => r.submissions[0].name.includes("2025")).every((r) => r.starter.length === 2)).toBe(true);
  expect(read.filter((r) => !r.submissions[0].name.includes("2025")).every((r) => r.starter.length === 1)).toBe(true);
  expect(JSON.parse(calls.find(([op]) => op === "load_earlier")![1][1])).toEqual({ "s0 (Lab, 2025)": 0, "s1 (Lab, 2025)": 0 });
  expect(calls.filter(([op]) => op === "load").every(([, [slices]]) => !JSON.stringify(slices).includes("2025"))).toBe(true);
  expect(result.earlier!.copies).toEqual([{ ...people(1)[0], name: "s0 (Lab, 2025)", was: "s0", from: "Lab, 2025", classId: "old" }]);
  expect(result.earlier!.classes).toEqual([{ title: "Lab, 2025", count: 3 }]);
  expect(steps.at(-1)).toEqual({ stage: "comparing", done: 9, total: 9 });
});
