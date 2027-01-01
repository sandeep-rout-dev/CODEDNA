/** Runs a class's programs on the teacher's tests, each student in a sealed area of their own. */
import { Pool } from "../engine/pool";
import type { Submission } from "../engine/types";
import { isSource, languageOf, type Runner, runnerOf } from "../intake/languages";
import { Compilers } from "./compile";
import { COMPILER, type CompilerKind, filesOf, labelOf, MAX_OUTPUT, Seal } from "./seal";
import type { CaseStatus, RawCase, RawRun, TestResults, TestSettings } from "./types";

/** The message is safe to show to the teacher. */
export class TesterError extends Error {}

const AT_ONCE = 4;
const GRACE = 10_000; // milliseconds for the sealed area's own work between two tests

// ---- which file starts the program ------------------------------------------------

const IMPORT = /^[ \t]*(?:from[ \t]+([\w.]+)[ \t]+import[ \t]*(\([^)]*\)|[^\n]*)|import[ \t]+([^\n]*))/gm;
const stem = (path: string) => path.split("/").at(-1)!.replace(/\.[^.]+$/, "");
const SCRIPT_IMPORT = /(?:\brequire\s*\(|\bimport\s*\(|\bfrom\b|\bimport\b)\s*(["'`])([^"'`\n]+)\1/g;
const STARTS: Record<Runner, string[]> = { python: ["main"], script: ["main", "index", "app"], native: ["main"], java: ["Main", "main", "App", "Program"] };
/** A main function of C or C++, or a main method of Java, outside comments that take a whole line. */
const HAS_MAIN = { native: /^(?!\s*(?:\/\/|\*)).*\bmain\s*\(/m, java: /^(?!\s*(?:\/\/|\*)).*\bvoid\s+main\s*\(/m };

/** Every word in a file's import lines: more than the real module names, never fewer. */
function imported(text: string, runner: Runner): Set<string> {
  const words = new Set<string>();
  if (runner === "script") {
    for (const [, , from] of text.matchAll(SCRIPT_IMPORT)) if (from.startsWith(".")) words.add(stem(/\.[cm]?[jt]sx?$/.test(from) ? from : `${from}.js`));
    return words;
  }
  for (const [, from = "", names = "", modules = ""] of text.matchAll(IMPORT))
    for (const word of `${from} ${names} ${modules}`.match(/\w+/g) ?? []) words.add(word);
  return words;
}

export function chooseFile(
  submission: Submission, picked?: string,
): { main: string } | { notRun: string } | { choose: string[] } {
  if (submission.problem) return { notRun: submission.problem };
  const sources = submission.files.filter((f) => isSource(f.path));
  if (picked && sources.some((f) => f.path === picked && runnerOf(picked))) return { main: picked };
  // Python goes first where there is both, as it did when it was the only one.
  const runner = (["python", "script", "native", "java"] as const).find((r) => sources.some((f) => runnerOf(f.path) === r));
  if (!runner) {
    const languages = [...new Set(sources.map((f) => languageOf(f.path)))].join(" and ");
    return { notRun: languages ? `${languages}, so it was not run` : "No program file" };
  }
  const files = sources.filter((f) => runnerOf(f.path) === runner && !/\.d\.[cm]?ts$/.test(f.path));
  // Of these, only a file with a main function can start; the others are compiled along with it.
  const hasMain = runner === "native" || runner === "java" ? HAS_MAIN[runner] : null;
  const starters = hasMain && files.some((f) => hasMain.test(f.text)) ? files.filter((f) => hasMain.test(f.text)) : files;
  const paths = starters.map((f) => f.path);
  if (paths.length === 1) return { main: paths[0] };
  for (const name of STARTS[runner]) {
    const named = paths.filter((path) => stem(path) === name);
    if (named.length === 1) return { main: named[0] };
  }
  if (hasMain) return { choose: paths };
  const words = new Map(files.map((f) => [f.path, imported(f.text, runner)]));
  const starts = paths.filter((path) =>
    stem(path) !== "__init__" && !paths.some((other) => other !== path && words.get(other)!.has(stem(path))));
  return starts.length === 1 ? { main: starts[0] } : { choose: paths };
}

// ---- one program ------------------------------------------------------------------

const stopped = (status: CaseStatus, detail = ""): RawCase =>
  ({ status, output: "", detail, path: null, line: null });

/** Every test of one program. Time is measured here, where the program can't change it. */
export function runProgram(seal: Seal, request: string, tests: number, seconds: number, label = "Python", program?: Uint8Array): Promise<RawCase[]> {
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
    }, program).catch(() => finish(started || !cases.length ? stopped("error", `${label} stopped working`) : undefined));
  });
}

// ---- a class ----------------------------------------------------------------------

export function programsAtOnce(cores: number, memoryGb = 8) {
  return Math.min(memoryGb <= 4 ? 2 : AT_ONCE, Math.max(1, cores - 1));
}

type Options = {
  onProgress(done: number, total: number): void;
  /** Bytes of the compilers that have just arrived. */
  onDownload?(bytes: number): void;
  signal: AbortSignal;
  atOnce?: number;
  startSeal?: typeof Seal.start;
  startPool?: typeof Pool.start;
};

/** Aborting gives the results so far, with complete: false. */
export async function runTests(
  submissions: Submission[], settings: TestSettings,
  { onProgress, onDownload, signal, atOnce, startSeal = Seal.start, startPool = Pool.start }: Options,
): Promise<TestResults> {
  const notRun: Record<string, string> = {};
  const programs: { submission: Submission; main: string }[] = [];
  for (const submission of submissions) {
    const chosen = chooseFile(submission, settings.main[submission.name]);
    if ("main" in chosen && settings.kind === "function" && COMPILER[runnerOf(chosen.main)!])
      notRun[submission.name] = `${languageOf(chosen.main)}: only whole programs can be tested, not a function`;
    else if ("main" in chosen) programs.push({ submission, main: chosen.main });
    else notRun[submission.name] = "notRun" in chosen ? chosen.notRun : "Choose the file that starts the program";
  }

  const { deviceMemory } = navigator as { deviceMemory?: number };
  const lanes = Math.min(atOnce ?? programsAtOnce(navigator.hardwareConcurrency || 2, deviceMemory), programs.length);
  const runs: (RawRun | null)[] = programs.map(() => null);
  const alive = new Set<Seal>();
  const compilers = { compiler: new Compilers(startSeal), javac: new Compilers(startSeal, 2, "javac") };
  const stopping = new AbortController(); // ours: the teacher stopped, or nothing starts
  const stopAll = () => {
    stopping.abort();
    alive.forEach((seal) => seal.end());
    Object.values(compilers).forEach((c) => c.end());
  };
  let next = 0;
  let done = 0;
  const cantStart = new Set<number>();

  /** A new sealed runner, or nothing when the run was stopped meanwhile. */
  const open = async (runner: Runner) => {
    const starting = startSeal(runner).catch(() => (stopping.signal.aborted ? Promise.reject() : startSeal(runner)));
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
      const runner = runnerOf(main)!;
      let seal: Seal | null;
      let program: Uint8Array | undefined;
      try {
        const compiler = COMPILER[runner];
        if (compiler) {
          const made = await compilers[compiler].compile(submission.files, main);
          if (stopping.signal.aborted) return;
          if (!(made instanceof Uint8Array)) {
            runs[at] = { name: submission.name, main, cases: settings.tests.map(() => made) };
            onProgress(++done, programs.length);
            continue;
          }
          program = made;
        }
        seal = await open(runner);
      } catch (error) {
        if (stopping.signal.aborted) return;
        if (done === 0) throw Object.assign(error as Error, { label: labelOf(runner) }); // nothing can start here at all
        cantStart.add(at); // others have run, so this is likely a passing problem: keep their results
        continue;
      }
      if (!seal) return;
      try {
        const request = JSON.stringify({
          files: submission.files.map(({ path, text }) => ({ path, text })), main,
          kind: settings.kind, tests: settings.tests.map((t) => t.input), outputLimit: MAX_OUTPUT,
        });
        const cases = await runProgram(seal, request, settings.tests.length, settings.seconds, labelOf(runner), program);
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
  // Asked for here as well, to say how far it is. A failure is noticed when a compiler starts.
  const wanted = new Set(programs.map((p) => COMPILER[runnerOf(p.main)!]).filter((kind): kind is CompilerKind => !!kind));
  if (onDownload) for (const kind of wanted) filesOf(kind, onDownload).catch(() => {});
  signal.addEventListener("abort", stopAll, { once: true });
  if (signal.aborted) stopAll();
  try {
    await Promise.all(Array.from({ length: lanes }, lane));
  } catch (error) {
    stopAll();
    if (!signal.aborted)
      throw new TesterError(
        `${(error as { label?: string } | undefined)?.label ?? "The runner"} could not be started in the sealed area. Check your connection, that your browser is ` +
          "up to date, and that no extension blocks parts of this site, then try again.", { cause: error },
      );
  } finally {
    signal.removeEventListener("abort", stopAll);
    Object.values(compilers).forEach((c) => c.end());
  }

  programs.forEach(({ submission, main }, i) => {
    if (cantStart.has(i)) notRun[submission.name] = `${labelOf(runnerOf(main)!)} could not be started for this program. Run the tests again to try it.`;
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
