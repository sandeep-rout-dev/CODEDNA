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
/** Judges like the engine: everything, or the numbers alone. */
const judge = vi.fn(async (settings: TestSettings, runs: { cases: RawCase[] }[]) => {
  const form = (s: string) => (settings.numbersOnly ? (s.match(/[\d.]+/g) ?? []).map(Number).join(" ") : s.trim().replace(/\.0\b/g, ""));
  return runs[0].cases.map((c, i) => form(c.output) === form(settings.tests[i].expected!));
});
const signal = new AbortController().signal;
const outcomes = async (a: JudgedCase[], b: JudgedCase[]) =>
  (await compareBehaviour(A, B, a.map((_, i) => `${i}`), { run: runner(a, b), judge, signal })).map((c) => c.outcome);

test("equal answers are the same, with numbers compared as numbers", async () => {
  expect(await outcomes([ok("30\n"), ok("7\n"), ok("")], [ok("30.0\n"), ok("8\n"), ok("\n")])).toEqual(["same", "different", "same"]);
});

test("equal numbers with other words are told apart from the same answer", async () => {
  expect(await outcomes([ok("3 is odd\n"), ok("Highest: 7\n"), ok("yes\n")], [ok("3 is even\n"), ok("Top mark: 7\n"), ok("no\n")]))
    .toEqual(["words", "words", "different"]);
});

test("two failures are not agreement, and one failure is a difference", async () => {
  expect(await outcomes([ok("1\n"), crash()], [crash(), crash()])).toEqual(["different", "failed"]);
});

test("a program that could not be run is reported, not counted", async () => {
  const run = vi.fn(async (_: unknown, settings: TestSettings): Promise<TestResults> => ({
    ranAt: "", complete: true, settings, references: [], shared: [],
    students: [{ name: "A", cases: [ok("1\n")], passed: 0 }], notRun: { B: "Python could not be started for this program." },
  }));
  await expect(compareBehaviour(A, B, ["1"], { run, judge, signal }))
    .rejects.toThrow("Program B could not be run: Python could not be started for this program.");
});
