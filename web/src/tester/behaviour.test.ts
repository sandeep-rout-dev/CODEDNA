import { expect, test, vi } from "vitest";
import { compareBehaviour } from "./behaviour";
import type { JudgedCase, RawCase, TestResults, TestSettings } from "./types";

const ok = (output: string): JudgedCase => ({ status: "ok", output, detail: "", path: null, line: null, passed: null, message: "" });
const crash = (): JudgedCase => ({ ...ok(""), status: "error", detail: "ValueError: x", message: "ValueError: x (line 1)" });
const A = [{ path: "a.py", text: "print(input())" }];
const B = [{ path: "b.py", text: "print(input().strip())" }];

function runner(a: JudgedCase[], b: JudgedCase[]) {
  return vi.fn(async (_: unknown, settings: TestSettings): Promise<TestResults> => ({
    ranAt: "", complete: true, settings, references: settings.tests.map(() => null), notRun: {}, shared: [],
    students: [{ name: "A", cases: a, passed: 0 }, { name: "B", cases: b, passed: 0 }],
  }));
}
/** Judges like the engine: B passes where its output equals A's as numbers. */
const judge = vi.fn(async (settings: TestSettings, runs: { cases: RawCase[] }[]) =>
  runs[0].cases.map((c, i) => Number(c.output) === Number(settings.tests[i].expected)));

test("outputs that the judge counts as equal are the same, and differences are listed", async () => {
  const run = runner([ok("30\n"), ok("7\n"), ok("1\n")], [ok("30.0\n"), ok("8\n"), ok("1\n")]);
  const found = await compareBehaviour(A, B, ["1 2", "3", "4"], { run, judge, signal: new AbortController().signal });
  expect(found).toMatchObject({ same: 2, total: 3 });
  expect(found.cases.map((c) => c.same)).toEqual([true, false, true]);
  expect(judge.mock.calls[0][0].tests.map((t) => t.expected)).toEqual(["30\n", "7\n", "1\n"]);
  expect((run.mock.calls[0][0] as { name: string }[]).map((s) => s.name)).toEqual(["A", "B"]);
});

test("a program that crashes behaves differently, even with the same partial output", async () => {
  const run = runner([ok("1\n"), crash()], [crash(), crash()]);
  const found = await compareBehaviour(A, B, ["x", "y"], { run, judge, signal: new AbortController().signal });
  expect(found.cases.map((c) => c.same)).toEqual([false, true]);
});

test("two programs that both print nothing behave the same", async () => {
  const run = runner([ok("")], [ok("\n")]);
  expect((await compareBehaviour(A, B, [""], { run, judge, signal: new AbortController().signal })).same).toBe(1);
});

test("a program that could not be run is reported, not counted", async () => {
  const run = vi.fn(async (_: unknown, settings: TestSettings): Promise<TestResults> => ({
    ranAt: "", complete: true, settings, references: [], shared: [],
    students: [{ name: "A", cases: [ok("1\n")], passed: 0 }], notRun: { B: "Python could not be started for this program." },
  }));
  await expect(compareBehaviour(A, B, ["1"], { run, judge, signal: new AbortController().signal }))
    .rejects.toThrow("Program B could not be run: Python could not be started for this program.");
});

test("with numbers only, different words around the same numbers are the same, but words alone still count", async () => {
  const run = runner([ok("Highest: 7\n"), ok("yes\n")], [ok("Top mark: 7\n"), ok("no\n")]);
  const engine = vi.fn(async (settings: TestSettings, runs: { cases: RawCase[] }[]) => {
    const form = (s: string) => (settings.numbersOnly ? (s.match(/\d+/g) ?? []).join(" ") : s.trim());
    return runs[0].cases.map((c, i) => form(c.output) === form(settings.tests[i].expected!));
  });
  const signal = new AbortController().signal;
  const loose = await compareBehaviour(A, B, ["1", "2"], { run, judge: engine, signal, numbersOnly: true });
  expect(loose.cases.map((c) => c.same)).toEqual([true, false]);
  const strict = await compareBehaviour(A, B, ["1", "2"], { run, judge: engine, signal });
  expect(strict.cases.map((c) => c.same)).toEqual([false, false]);
});
