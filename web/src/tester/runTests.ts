/** Runs a class's Python programs on the teacher's tests, each student in a Python of their own. */
import { Pool } from "../engine/pool";
import type { Submission } from "../engine/types";
import { isSource, languageOf } from "../intake/languages";
import { MAX_OUTPUT, Seal } from "./seal";
import type { CaseStatus, RawCase, RawRun, TestResults, TestSettings } from "./types";

/** The message is safe to show to the teacher. */
export class TesterError extends Error {}

const AT_ONCE = 4;
const GRACE = 10_000; // milliseconds for the sealed area's own work between two tests

// ---- which file starts the program ------------------------------------------------

const IMPORT = /^[ \t]*(?:from[ \t]+([\w.]+)[ \t]+import[ \t]*(\([^)]*\)|[^\n]*)|import[ \t]+([^\n]*))/gm;
const stem = (path: string) => path.split("/").at(-1)!.replace(/\.py$/i, "");

/** Every word in a file's import lines: more than the real module names, never fewer. */
function imported(text: string): Set<string> {
  const words = new Set<string>();
  for (const [, from = "", names = "", modules = ""] of text.matchAll(IMPORT))
    for (const word of `${from} ${names} ${modules}`.match(/\w+/g) ?? []) words.add(word);
  return words;
}

export function chooseFile(
  submission: Submission, picked?: string,
): { main: string } | { notRun: string } | { choose: string[] } {
  if (submission.problem) return { notRun: submission.problem };
  const sources = submission.files.filter((f) => isSource(f.path));
  const python = sources.filter((f) => languageOf(f.path) === "Python");
  if (!python.length) {
    const languages = [...new Set(sources.map((f) => languageOf(f.path)))].join(" and ");
    return { notRun: languages ? `${languages}, so it was not run` : "No Python file" };
  }
  const paths = python.map((f) => f.path);
  if (picked && paths.includes(picked)) return { main: picked };
  if (paths.length === 1) return { main: paths[0] };
  const named = paths.filter((path) => stem(path) === "main");
  if (named.length === 1) return { main: named[0] };
  const words = new Map(python.map((f) => [f.path, imported(f.text)]));
  const starts = paths.filter((path) =>
    stem(path) !== "__init__" && !paths.some((other) => other !== path && words.get(other)!.has(stem(path))));
  return starts.length === 1 ? { main: starts[0] } : { choose: paths };
}

// ---- one program ------------------------------------------------------------------

const stopped = (status: CaseStatus, detail = ""): RawCase =>
  ({ status, output: "", detail, path: null, line: null });

/** Every test of one program. Time is measured here, where the program can't change it. */
export function runProgram(seal: Seal, request: string, tests: number, seconds: number): Promise<RawCase[]> {
  return new Promise((resolve) => {
    const cases: RawCase[] = [];
    let timer = 0;
    let started = false; // a test is running now
    const finish = (last?: RawCase) => {
      clearTimeout(timer);
      if (last && cases.length < tests) cases.push(last);
      while (cases.length < tests) cases.push(stopped("not_tried"));
      resolve(cases);
    };
    const wait = (milliseconds: number) => {
      clearTimeout(timer);
      timer = setTimeout(finish, milliseconds, stopped("timeout")) as unknown as number;
    };
    wait(seconds * 1000 + GRACE);
    seal.run(request, (message) => {
      if ("finished" in message) return finish();
      if ("start" in message) {
        started = true;
        return wait(seconds * 1000);
      }
      started = false;
      wait(GRACE);
      const { case: _, ...result } = message;
      cases.push(result);
      // It may catch every exception and go on, so don't wait for it to finish.
      if (result.status === "output_limit" || result.status === "memory") finish();
      // Only a test that had started, or the first, is blamed; the rest were not tried.
    }).catch(() => finish(started || !cases.length ? stopped("error", "Python stopped working") : undefined));
  });
}

// ---- a class ----------------------------------------------------------------------

export function programsAtOnce(cores: number, memoryGb = 8) {
  return Math.min(memoryGb <= 4 ? 2 : AT_ONCE, Math.max(1, cores - 1));
}

type Options = {
  onProgress(done: number, total: number): void;
  signal: AbortSignal;
  atOnce?: number;
  startSeal?: typeof Seal.start;
  startPool?: typeof Pool.start;
};

/** Aborting gives the results so far, with complete: false. */
export async function runTests(
  submissions: Submission[], settings: TestSettings,
  { onProgress, signal, atOnce, startSeal = Seal.start, startPool = Pool.start }: Options,
): Promise<TestResults> {
  const notRun: Record<string, string> = {};
  const programs: { submission: Submission; main: string }[] = [];
  for (const submission of submissions) {
    const chosen = chooseFile(submission, settings.main[submission.name]);
    if ("main" in chosen) programs.push({ submission, main: chosen.main });
    else notRun[submission.name] = "notRun" in chosen ? chosen.notRun : "Choose the file that starts the program";
  }

  const { deviceMemory } = navigator as { deviceMemory?: number };
  const lanes = Math.min(atOnce ?? programsAtOnce(navigator.hardwareConcurrency || 2, deviceMemory), programs.length);
  const runs: (RawRun | null)[] = programs.map(() => null);
  const alive = new Set<Seal>();
  const stopping = new AbortController(); // ours: the teacher stopped, or Python doesn't start
  const stopAll = () => {
    stopping.abort();
    alive.forEach((seal) => seal.end());
  };
  let next = 0;
  let done = 0;
  const cantStart = new Set<number>();

  /** A new sealed Python, or nothing when the run was stopped meanwhile. */
  const open = async () => {
    const starting = startSeal().catch(() => (stopping.signal.aborted ? Promise.reject() : startSeal()));
    void starting.then((seal) => stopping.signal.aborted && seal.end(), () => {});
    const seal = await Promise.race([
      starting,
      new Promise<null>((resolve) => stopping.signal.addEventListener("abort", () => resolve(null), { once: true })),
    ]);
    if (!seal || stopping.signal.aborted) return null;
    alive.add(seal);
    return seal;
  };
  const lane = async () => {
    while (next < programs.length && !stopping.signal.aborted) {
      const at = next++;
      const { submission, main } = programs[at];
      let seal: Seal | null;
      try {
        seal = await open();
      } catch (error) {
        if (done === 0) throw error; // Python can't start here at all
        cantStart.add(at); // others have run, so this is likely a passing problem: keep their results
        continue;
      }
      if (!seal) return;
      try {
        const request = JSON.stringify({
          files: submission.files.map(({ path, text }) => ({ path, text })), main,
          kind: settings.kind, tests: settings.tests.map((t) => t.input), outputLimit: MAX_OUTPUT,
        });
        const cases = await runProgram(seal, request, settings.tests.length, settings.seconds);
        if (stopping.signal.aborted) return; // it was stopped by us, which says nothing about the program
        runs[at] = { name: submission.name, main, cases };
        onProgress(++done, programs.length);
      } finally {
        alive.delete(seal);
        seal.end();
      }
    }
  };

  onProgress(0, programs.length);
  signal.addEventListener("abort", stopAll, { once: true });
  if (signal.aborted) stopAll();
  try {
    await Promise.all(Array.from({ length: lanes }, lane));
  } catch (error) {
    stopAll();
    if (!signal.aborted)
      throw new TesterError(
        "Python could not be started in the sealed area. Check your connection, that your browser is " +
          "up to date, and that no extension blocks parts of this site, then try again.", { cause: error },
      );
  } finally {
    signal.removeEventListener("abort", stopAll);
  }

  programs.forEach(({ submission }, i) => {
    if (cantStart.has(i)) notRun[submission.name] = "Python could not be started for this program. Run the tests again to try it.";
    else if (!runs[i]) notRun[submission.name] = "Stopped before it finished";
  });
  const finished = runs.filter((run) => run !== null);
  const judged = await askEngine("judge_tests", { settings, runs: finished }, startPool);
  // Stop may be pressed while the results are judged: only a program without a result makes a run incomplete.
  const complete = programs.every((_, i) => runs[i] !== null || cantStart.has(i));
  return { ranAt: new Date().toISOString(), complete, settings, notRun, ...judged, students: shorten(judged.students) };
}

/** Keep the results of a class small enough to save: far more than normal programs print. */
export function shorten(students: TestResults["students"], most = 20_000_000): TestResults["students"] {
  const size = students.reduce((sum, s) => s.cases.reduce((n, c) => n + c.output.length, sum), 0);
  if (size <= most) return students;
  return students.map((s) => ({
    ...s, cases: s.cases.map((c) => (c.output.length > 2000 ? { ...c, output: c.output.slice(0, 2000), cut: true } : c)),
  }));
}

// ---- the engine -------------------------------------------------------------------

async function askEngine(op: string, request: unknown, startPool: typeof Pool.start) {
  let pool: Pool | null = null;
  try {
    pool = await startPool(1);
    const answer = JSON.parse(await pool.call<string>(0, op, [JSON.stringify(request)]));
    pool.release();
    return answer;
  } catch (error) {
    pool?.stop();
    throw new TesterError("The engine could not be loaded or stopped unexpectedly. Try again.", { cause: error });
  }
}

/** What the teacher should fix before running: at most one message per test. */
export const checkTests = (settings: TestSettings, startPool = Pool.start): Promise<{ test: number; message: string }[]> =>
  askEngine("check_tests", settings, startPool);

export const makeInputs = (
  spec: string, count: number, startPool = Pool.start,
): Promise<{ inputs: string[] } | { problem: string }> => askEngine("make_inputs", { spec, count }, startPool);

/** Judge some runs against the settings' expected answers; for each case of the first run, whether it passed. */
export async function judgeRuns(settings: TestSettings, runs: RawRun[], startPool = Pool.start): Promise<boolean[]> {
  const judged = await askEngine("judge_tests", { settings, runs }, startPool);
  return (judged.students[0]?.cases ?? []).map((c: { passed: boolean | null }) => c.passed === true);
}
