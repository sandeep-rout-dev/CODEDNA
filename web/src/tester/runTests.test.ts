import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Submission } from "../engine/types";
import { chooseFile, programsAtOnce, runTests, shorten } from "./runTests";
import type { Seal, SealMessage } from "./seal";
import type { RawCase, RawRun, TestSettings } from "./types";

const person = (name: string, files: Record<string, string>, more = {}): Submission =>
  ({ name, files: Object.entries(files).map(([path, text]) => ({ path, text })), submittedAt: null, ...more });
const settings = (tests = 2, more: Partial<TestSettings> = {}): TestSettings => ({
  kind: "program", tests: Array.from({ length: tests }, (_, i) => ({ input: String(i), expected: null })),
  tolerance: null, numbersOnly: false, seconds: 5, main: {}, ...more,
});
const ok = (output: string): RawCase => ({ status: "ok", output, detail: "", path: null, line: null });

// ---- which file starts the program --------------------------------------------------

test.each<[string, Submission, object]>([
  ["nothing that runs here", person("a", { "Main.kt": "", "B.kt": "" }), { notRun: "Kotlin, so it was not run" }],
  ["two other languages", person("a", { "Main.kt": "", "b.go": "", "x.h": "" }), { notRun: "Kotlin and Go and C++, so it was not run" }],
  ["nothing to read", person("a", {}, { problem: "The zip is damaged" }), { notRun: "The zip is damaged" }],
  ["no code at all", person("a", { "notes.txt": "" }), { notRun: "No program file" }],
  ["the only Python file", person("a", { "Main.java": "", "x.py": "", "notes.txt": "" }), { main: "x.py" }],
  ["main.py", person("a", { "work/main.py": "", "work/other.py": "" }), { main: "work/main.py" }],
  ["two called main.py", person("a", { "1/main.py": "", "2/main.py": "" }), { choose: ["1/main.py", "2/main.py"] }],
  ["the one that isn't imported", person("a", { "run.py": "from  shapes import (\n  area)\nimport util as u, os", "shapes.py": "import math", "util.py": "" }), { main: "run.py" }],
  ["a package", person("a", { "run.py": "from parts import one", "parts/__init__.py": "", "parts/one.py": "" }), { main: "run.py" }],
  ["a name in a comment is no import", person("a", { "a.py": "# import b", "b.py": "x = 'import a'" }), { choose: ["a.py", "b.py"] }],
  ["C with a header", person("a", { "Main.java": "", "x.c": "", "x.h": "" }), { main: "x.c" }],
  ["the C++ file with main", person("a", { "a.cpp": "// int main() here?\nint f() { return 1; }", "z.cpp": "#include \"a.h\"\nint main() { }", "a.h": "int main_menu();" }), { main: "z.cpp" }],
  ["two programs in C", person("a", { "one.c": "int main(void) {}", "two.c": "void main() {}", "lib.c": "" }), { choose: ["one.c", "two.c"] }],
  ["the Java file with a main method", person("a", { "Shape.java": "class Shape {}", "Run.java": "class Run { public static void main(String[] a) {} }" }), { main: "Run.java" }],
  ["Main.java of two", person("a", { "Old.java": "void main(", "Main.java": "void main(" }), { main: "Main.java" }],
  ["two Java programs", person("a", { "A.java": "static void main(", "B.java": "static void main(" }), { choose: ["A.java", "B.java"] }],
  ["the only script", person("a", { "Main.java": "", "x.js": "" }), { main: "x.js" }],
  ["Python before a script, as always", person("a", { "x.js": "", "y.py": "" }), { main: "y.py" }],
  ["index.js, when nothing is called main", person("a", { "index.js": "", "app.js": "", "z.js": "" }), { main: "index.js" }],
  ["the script that nobody asks for", person("a", { "run.ts": "import { a } from './lib/shapes.js'\nimport fs from 'fs'", "lib/shapes.ts": "export const a = require(\"./more\")", "lib/more.ts": "", "types.d.ts": "" }), { main: "run.ts" }],
])("which file starts: %s", (_, submission, chosen) => {
  expect(chooseFile(submission)).toEqual(chosen);
});

test("the teacher's choice wins, unless that file is gone", () => {
  const files = person("a", { "main.py": "", "b.py": "" });
  expect(chooseFile(files, "b.py")).toEqual({ main: "b.py" });
  expect(chooseFile(files, "gone.py")).toEqual({ main: "main.py" });
  expect(chooseFile(person("a", { "main.py": "", "b.js": "", "c.java": "" }), "b.js")).toEqual({ main: "b.js" });
  expect(chooseFile(person("a", { "main.py": "", "c.go": "" }), "c.go")).toEqual({ main: "main.py" });
});

test("how many run at once", () => {
  expect([programsAtOnce(16), programsAtOnce(4), programsAtOnce(1), programsAtOnce(16, 4)]).toEqual([4, 3, 1, 2]);
});

// ---- running a class ------------------------------------------------------------------

type Say = (message: SealMessage) => void;
const log = { alive: 0, most: 0, started: 0, ended: 0, judged: [] as RawRun[] };

/** A sealed Python whose programs are plain functions, by the text of their main file. */
function sealWith(programs: Record<string, (say: Say) => Promise<void>>) {
  return async () => {
    log.started++;
    log.most = Math.max(log.most, ++log.alive);
    let stop = (_: Error) => {};
    const stopped = new Promise<void>((_, reject) => (stop = reject));
    stopped.catch(() => {});
    let over = false;
    return {
      run: (request: string, heard: Say) => {
        const { files } = JSON.parse(request);
        return Promise.race([programs[files[0].text]((m) => over || heard(m)), stopped]);
      },
      end() {
        if (over) return;
        over = true;
        log.alive--;
        log.ended++;
        stop(new Error("stopped"));
      },
    } as unknown as Seal;
  };
}
const good = (n = 2) => async (say: Say) => {
  for (let i = 0; i < n; i++) {
    say({ start: i });
    await new Promise((r) => setTimeout(r, 100));
    say({ case: i, ...ok(`${i}\n`) });
  }
  say({ finished: true });
};
const PROGRAMS = {
  good: good(),
  loop: async (say: Say) => {
    say({ start: 0 });
    say({ case: 0, ...ok("0\n") });
    say({ start: 1 });
    await new Promise(() => {});
  },
  crash: async (say: Say) => {
    say({ start: 0 });
    throw new Error("dead");
  },
  flood: async (say: Say) => {
    say({ start: 0 });
    say({ case: 0, ...ok("xxx"), status: "output_limit" });
    await new Promise(() => {}); // catches everything and goes on
  },
  silent: () => new Promise<void>(() => {}),
};

/** Judges like web.py would, without the judging. */
const startPool = (async () => ({
  call: async (_: number, op: string, [request]: string[]) => {
    expect(op).toBe("judge_tests");
    const { runs, settings } = JSON.parse(request);
    log.judged = runs;
    return JSON.stringify({
      references: settings.tests.map(() => null), shared: [],
      students: runs.map((r: RawRun) => ({ name: r.name, cases: r.cases, passed: 0 })),
    });
  },
  release() {}, stop() {},
})) as never;

const go = (codes: string[], more = {}) =>
  runTests(codes.map((code, i) => person(`s${i}`, { "a.py": code })), settings(), {
    onProgress: () => {}, signal: new AbortController().signal, atOnce: 2,
    startSeal: sealWith(PROGRAMS), startPool, ...more,
  });
const statuses = (results: { students: { name: string; cases: RawCase[] }[] }) =>
  Object.fromEntries(results.students.map((s) => [s.name, s.cases.map((c) => c.status).join(" ")]));

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(log, { alive: 0, most: 0, started: 0, ended: 0, judged: [] });
});
afterEach(() => void vi.useRealTimers());

test("one bad program never changes another's result", async () => {
  const running = go(["good", "loop", "crash", "good", "flood", "silent", "good"]);
  await vi.advanceTimersByTimeAsync(60_000);
  const results = await running;
  expect(statuses(results)).toEqual({
    s0: "ok ok", s1: "ok timeout", s2: "error not_tried", s3: "ok ok", s4: "output_limit not_tried",
    s5: "timeout not_tried", s6: "ok ok",
  });
  expect(log.judged.map((r) => r.name)).toEqual(["s0", "s1", "s2", "s3", "s4", "s5", "s6"]); // class order
  expect(log.judged[2].cases[0].detail).toBe("Python stopped working");
  expect(results).toMatchObject({ complete: true, notRun: {}, settings: settings() });
  expect(log).toMatchObject({ alive: 0, most: 2, started: 7, ended: 7 });
});

test("the limit counts each test, not the whole program", async () => {
  const slow = { slow: async (say: Say) => {
    for (const i of [0, 1]) {
      say({ start: i });
      await new Promise((r) => setTimeout(r, 4000));
      say({ case: i, ...ok("") });
    }
    say({ finished: true });
  } };
  const running = go(["slow"], { startSeal: sealWith(slow) });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(statuses(await running)).toEqual({ s0: "ok ok" });
});

test("stopping keeps the students that were finished", async () => {
  const stop = new AbortController();
  const progress: string[] = [];
  const running = go(["good", "loop", "good", "good"], {
    signal: stop.signal, onProgress: (done: number, total: number) => progress.push(`${done}/${total}`),
  });
  await vi.advanceTimersByTimeAsync(300);
  stop.abort();
  const results = await running;
  expect(statuses(results)).toEqual({ s0: "ok ok" });
  expect(results.complete).toBe(false);
  expect(results.notRun).toEqual({ s1: "Stopped before it finished", s2: "Stopped before it finished", s3: "Stopped before it finished" });
  expect(progress).toEqual(["0/4", "1/4"]);
  expect(log.alive).toBe(0);
});

test("students who can't be run are listed with the reason", async () => {
  const running = runTests(
    [person("a", { "A.kt": "" }), person("b", { "a.py": "good" }), person("c", { "x.py": "", "y.py": "" })],
    settings(), { onProgress() {}, signal: new AbortController().signal, startSeal: sealWith(PROGRAMS), startPool },
  );
  await vi.advanceTimersByTimeAsync(1000);
  expect((await running).notRun).toEqual({
    a: "Kotlin, so it was not run", c: "Choose the file that starts the program",
  });
});

test("a sealed Python that doesn't start is tried once more", async () => {
  let failures = 1;
  const real = sealWith(PROGRAMS);
  const startSeal = () => (failures-- > 0 ? Promise.reject(new Error("no")) : real());
  const running = go(["good", "good"], { startSeal });
  await vi.advanceTimersByTimeAsync(1000);
  expect(statuses(await running)).toEqual({ s0: "ok ok", s1: "ok ok" });

  failures = 99;
  const failing = expect(go(["good", "good"], { startSeal })).rejects.toThrow("Python could not be started");
  await vi.advanceTimersByTimeAsync(1000);
  await failing;
  expect(log.alive).toBe(0);
});

test("stopping doesn't wait for a Python that is still starting, and that one is ended too", async () => {
  const stop = new AbortController();
  const real = sealWith(PROGRAMS);
  const startSeal = () => new Promise((r) => setTimeout(r, 5000)).then(real);
  const running = go(["good"], { startSeal, signal: stop.signal });
  stop.abort();
  expect((await running).students).toEqual([]);
  await vi.advanceTimersByTimeAsync(6000);
  expect(log).toMatchObject({ started: 1, ended: 1, alive: 0 });
});

test("only enormous results are shortened", () => {
  const student = (length: number) => ({ name: "a", passed: 1, cases: [{ ...ok("x".repeat(length)), passed: true, message: "" }] });
  expect(shorten([student(5000)], 10_000)[0].cases[0].output).toHaveLength(5000);
  expect(shorten([student(5000), student(100), student(6000)], 10_000).map((s) => s.cases[0].output.length)).toEqual([2000, 100, 2000]);
});

test("a Python that won't start for one student, once others have run, costs only that student", async () => {
  let calls = 0;
  const real = sealWith(PROGRAMS);
  const startSeal = () => (++calls === 3 || calls === 4 ? Promise.reject(new Error("no")) : real());
  const running = go(["good", "good", "good", "good"], { startSeal, atOnce: 1 });
  await vi.advanceTimersByTimeAsync(5000);
  const results = await running;
  expect(statuses(results)).toEqual({ s0: "ok ok", s1: "ok ok", s3: "ok ok" });
  expect(results.notRun).toEqual({ s2: "Python could not be started for this program. Run the tests again to try it." });
  expect(results.complete).toBe(true);
  expect(log.alive).toBe(0);
});

test("stopping while the results are being judged doesn't make a full run look stopped", async () => {
  const stop = new AbortController();
  let judging = () => {};
  const slowPool = (async () => {
    const pool = await (startPool as unknown as () => Promise<{ call: (...a: unknown[]) => Promise<string> }>)();
    return { ...pool, call: async (...a: unknown[]) => { await new Promise<void>((r) => (judging = r)); return pool.call(...a); } };
  }) as never;
  const running = go(["good", "good"], { signal: stop.signal, startPool: slowPool });
  await vi.advanceTimersByTimeAsync(1000);
  stop.abort();
  judging();
  const results = await running;
  expect(statuses(results)).toEqual({ s0: "ok ok", s1: "ok ok" });
  expect(results.complete).toBe(true);
  expect(results.notRun).toEqual({});
});

test("Python stopping between two tests is not blamed on the test that never started", async () => {
  const between = async (say: Say) => {
    say({ start: 0 });
    say({ case: 0, ...ok("1\n") });
    throw new Error("Python died");
  };
  const during = async (say: Say) => {
    say({ start: 0 });
    say({ case: 0, ...ok("1\n") });
    say({ start: 1 });
    throw new Error("Python died");
  };
  const running = go(["between", "during"], { startSeal: sealWith({ ...PROGRAMS, between, during }) });
  await vi.advanceTimersByTimeAsync(1000);
  expect(statuses(await running)).toEqual({ s0: "ok not_tried", s1: "ok error" });
});

test("shortened outputs are marked as cut", () => {
  const student = (length: number) => ({ name: "a", passed: 1, cases: [{ ...ok("x".repeat(length)), passed: true, message: "" }] });
  const [long, short] = shorten([student(5000), student(100), student(6000)], 10_000);
  expect(long.cases[0].cut).toBe(true);
  expect(short.cases[0].cut).toBeUndefined();
});
