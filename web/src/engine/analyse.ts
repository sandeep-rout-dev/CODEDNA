/** Analyse a class across several workers. All scoring happens in Python. */
import type { Kind } from "../intake/read";
import { Pool, workerCount } from "./pool";
import { labelled } from "./earlier";
import { type ClassResult, type EarlierClass, type EarlierResult, type PairComparison, type PairDetail, pairKey, type PairSummary, type SourceFile,
         type Submission } from "./types";

export type Progress = { stage: "loading" | "reading" | "comparing"; done: number; total: number };

/** The message is safe to show to the teacher. */
export class EngineError extends Error {}

type Options = {
  onProgress(progress: Progress): void;
  signal: AbortSignal;
  startPool?: typeof Pool.start;
  workers?: number;
  /** Classes from an earlier time to compare this one with as well. */
  earlier?: EarlierClass[];
  /** Essays are compared by their words, programs by their structure. */
  kind?: Kind;
};

export async function analyseClass(
  submissions: Submission[], starter: SourceFile[], options: Options,
): Promise<ClassResult> {
  const { deviceMemory } = navigator as { deviceMemory?: number };
  const most = options.workers ?? workerCount(navigator.hardwareConcurrency || 2, deviceMemory);
  const size = Math.max(1, Math.min(most, submissions.length));
  try {
    return await attempt(submissions, starter, options, size, false);
  } catch (error) {
    options.signal.throwIfAborted();
    console.warn("Trying again with fewer workers:", error);
  }
  return attempt(submissions, starter, options, Math.max(1, size >> 1), true);
}

async function attempt(
  submissions: Submission[], starter: SourceFile[],
  { onProgress, signal, startPool = Pool.start, earlier = [], kind = "code" }: Options, size: number, careful: boolean,
): Promise<ClassResult> {
  signal.throwIfAborted();
  onProgress({ stage: "loading", done: 0, total: size });
  let pool: Pool;
  try {
    pool = await startPool(size, (done) => onProgress({ stage: "loading", done, total: size }));
  } catch (error) {
    throw new EngineError(
      "The comparison engine could not be loaded. Check your connection and that your browser " +
        "is up to date, then try again.", { cause: error },
    );
  }
  const abort = () => pool.stop();
  signal.addEventListener("abort", abort, { once: true });
  try {
    if (signal.aborted) pool.stop();
    const result = await compareAll(pool, submissions, starter, onProgress, careful, earlier, kind);
    signal.throwIfAborted();
    pool.release();
    return result;
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    pool.stop();
    throw new EngineError(
      "The comparison ran out of memory or stopped unexpectedly. Close other tabs and try " +
        "again, or compare fewer submissions at once.", { cause: error },
    );
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

const MAX_SKIPPED = 5; // more crashes than this are not the fault of single submissions

/** When `careful`, submissions are read one at a time, and one that crashes a worker is
 *  skipped and named instead of stopping the class. */
async function compareAll(
  pool: Pool, submissions: Submission[], starter: SourceFile[], onProgress: Options["onProgress"],
  careful: boolean, earlier: EarlierClass[], kind: Kind,
): Promise<ClassResult> {
  const workers = Array.from({ length: pool.size }, (_, i) => i);

  const old = labelled(submissions, earlier);
  const toRead = submissions.length + old.length;
  const skipped = new Map(submissions.flatMap((s) => (s.problem ? [[s.name, s.problem] as const] : [])));
  let crashes = 0;
  const perSlice = careful ? 1 : Math.max(1, Math.ceil(submissions.length / (pool.size * 4)));
  /** Reads some submissions in slices, in order; those a crash skipped are left out. */
  const readAll = async (all: Submission[], given: SourceFile[], before: number) => (await share(workers, all.length, perSlice,
    async (worker, from, to) => {
      const request = JSON.stringify({ submissions: all.slice(from, to), starter: given, ...(kind === "text" && { kind }) });
      try {
        return await pool.call<Uint8Array>(worker, "prepare_slice", [request]);
      } catch (error) {
        if (!careful || ++crashes > MAX_SKIPPED) throw error;
        skipped.set(all[from].name, "This submission could not be analysed");
        await pool.restart(worker);
        return null;
      }
    },
    (done) => onProgress({ stage: "reading", done: before + done, total: toRead }))).filter((slice) => slice !== null);
  const slices = await readAll(submissions, starter, 0);
  const oldSlices: Uint8Array[] = [];
  let before = submissions.length;
  for (const [group, c] of earlier.entries()) { // each class with its own starter code as well
    const members = old.filter((s) => s.group === group);
    oldSlices.push(...await readAll(members, [...starter, ...c.starter], before));
    before += members.length;
  }

  const loaded = await Promise.all(workers.map((w) => pool.call<string>(w, "load", [slices])));
  const { pairs } = JSON.parse(loaded[0]);
  let oldPairs = 0;
  if (old.length) {
    const classOf = JSON.stringify(Object.fromEntries(old.map((s) => [s.name, s.group])));
    const ready = await Promise.all(workers.map((w) => pool.call<string>(w, "load_earlier", [oldSlices, classOf])));
    oldPairs = JSON.parse(ready[0]).pairs;
  }
  onProgress({ stage: "comparing", done: 0, total: pairs + oldPairs });
  const compareIn = (op: string, count: number, before: number) =>
    share(workers, count, Math.max(1, Math.ceil(count / (pool.size * 8))),
      (worker, from, to) => pool.call<Uint8Array>(worker, op, [from, to]),
      (done) => onProgress({ stage: "comparing", done: before + done, total: pairs + oldPairs }));
  const result: ClassResult = JSON.parse(await pool.call<string>(0, "finish", [await compareIn("compare_range", pairs, 0)]));
  if (earlier.length) {
    const found: Omit<EarlierResult, "classes" | "copies"> = old.length
      ? JSON.parse(await pool.call<string>(0, "finish_earlier", [await compareIn("compare_earlier", oldPairs, pairs)]))
      : { compared: 0, found: 0, pairs: [], details: {} };
    const matched = new Set(found.pairs.map((p) => p.b));
    result.earlier = {
      ...found,
      classes: earlier.map((c) => ({ title: c.title, count: c.submissions.length })),
      copies: old.filter((s) => matched.has(s.name)).map(({ group: _, ...copy }) => copy),
    };
    for (const s of old) skipped.delete(s.name); // the list of skipped submissions is about this class
  }
  return skipped.size ? { ...result, failed: { ...result.failed, ...Object.fromEntries(skipped) } } : result;
}

/** Split 0..total into pieces; each worker takes the next piece when it is free. */
async function share<T>(
  workers: number[], total: number, size: number,
  work: (worker: number, from: number, to: number) => Promise<T>, onDone: (done: number) => void,
): Promise<T[]> {
  const results: T[] = [];
  let next = 0;
  let done = 0;
  await Promise.all(workers.map(async (worker) => {
    while (next < total) {
      const from = next;
      const to = Math.min(total, from + size);
      next = to;
      results[from / size] = await work(worker, from, to);
      done += to - from;
      onDone(done);
    }
  }));
  return results;
}

/** The stored explanation of a pair, or a new one worked out from its two submissions. */
export async function explainPair(
  result: ClassResult, pair: PairSummary, submissions: Submission[], starter: SourceFile[],
  startPool: typeof Pool.start = Pool.start, kind: Kind = "code",
): Promise<PairDetail> {
  const stored = result.details[pairKey(pair.a, pair.b)];
  if (stored) return stored;
  const find = (name: string) => submissions.find((s) => s.name === name);
  const request = { a: find(pair.a), b: find(pair.b), starter, ...(kind === "text" && { kind }),
                    percentile: pair.percentile, standout: pair.standout };
  const pool = await startPool(1);
  try {
    const detail = JSON.parse(await pool.call<string>(0, "explain_pair", [JSON.stringify(request)]));
    pool.release();
    return detail;
  } catch (error) {
    pool.stop();
    throw error;
  }
}

/** Which lines of one program the starter code removes, and how many lines hold code. */
export async function starterLines(
  file: SourceFile, starter: SourceFile[], startPool: typeof Pool.start = Pool.start,
): Promise<{ removed: number[]; code: number } | { problem: string }> {
  return ask("starter_lines", { file, starter }, startPool);
}

/** Two programs side by side, for the Similarity and Cross-Language Check. */
export async function comparePair(
  a: Submission, b: Submission, starter: SourceFile[], startPool: typeof Pool.start = Pool.start,
): Promise<PairComparison> {
  return ask("compare_pair", { a, b, starter }, startPool);
}

/** Two essays side by side, for Text Similarity. */
export async function compareEssays(a: Submission, b: Submission, startPool: typeof Pool.start = Pool.start): Promise<PairComparison> {
  return ask("compare_essays", { a, b }, startPool);
}

/** One question to one engine worker. */
async function ask(op: string, request: unknown, startPool: typeof Pool.start) {
  let pool: Pool | null = null;
  try {
    pool = await startPool(1);
    const found = JSON.parse(await pool.call<string>(0, op, [JSON.stringify(request)]));
    pool.release();
    return found;
  } catch (error) {
    pool?.stop();
    throw new EngineError("The comparison engine could not be loaded or stopped unexpectedly. Try again.", { cause: error });
  }
}
