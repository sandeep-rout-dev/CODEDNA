/**
 * Do two programs behave alike? Both run on the same inputs in the sealed area, then B's
 * answers are judged against A's by the engine, as the Code Tester judges a class: line-end
 * spaces never matter and numbers are compared as numbers.
 */
import type { SourceFile } from "../engine/types";
import { judgeRuns, runTests } from "./runTests";
import type { JudgedCase, RawCase, TestSettings } from "./types";

export type BehaviourCase = { input: string; a: JudgedCase; b: JudgedCase; same: boolean };
export type BehaviourResult = { same: number; total: number; cases: BehaviourCase[] };

type Options = {
  signal: AbortSignal;
  /** Ignore the words around numbers. Answers without any number are still compared in full. */
  numbersOnly?: boolean;
  onProgress?(done: number, total: number): void;
  run?: typeof runTests;
  judge?: (settings: TestSettings, runs: { name: string; main: string; cases: RawCase[] }[]) => Promise<boolean[]>;
};

const settingsFor = (inputs: string[], expected: (string | null)[], numbersOnly = false): TestSettings => ({
  kind: "program", tests: inputs.map((input, i) => ({ input, expected: expected[i] })),
  tolerance: 0.01, numbersOnly, seconds: 5, main: {},
});
const raw = ({ status, output, detail, path, line }: JudgedCase): RawCase => ({ status, output, detail, path, line });

export async function compareBehaviour(
  a: SourceFile[], b: SourceFile[], inputs: string[], { signal, numbersOnly = false, onProgress = () => {}, run = runTests, judge = judgeRuns }: Options,
): Promise<BehaviourResult> {
  const results = await run(
    [{ name: "A", files: a, submittedAt: null }, { name: "B", files: b, submittedAt: null }],
    settingsFor(inputs, inputs.map(() => null)), { signal, onProgress },
  );
  for (const name of ["A", "B"])
    if (results.notRun[name]) throw new Error(`Program ${name} could not be run: ${results.notRun[name]}`);
  const [one, two] = ["A", "B"].map((name) => results.students.find((s) => s.name === name)!.cases);
  const answers = one.map((c) => c.output);
  const runs = [{ name: "B", main: b[0].path, cases: two.map(raw) }];
  const judged = await judge(settingsFor(inputs, answers), runs);
  if (numbersOnly) {
    const loose = await judge(settingsFor(inputs, answers, true), runs);
    loose.forEach((same, i) => {
      if (same && /\d/.test(answers[i]) && /\d/.test(two[i].output)) judged[i] = true;
    });
  }
  const cases = inputs.map((input, i): BehaviourCase => {
    const [x, y] = [one[i], two[i]];
    const blank = !x.output.trim() && !y.output.trim();
    const bothFailed = x.status !== "ok" && x.status === y.status && x.detail === y.detail;
    const same = bothFailed || (x.status === "ok" && y.status === "ok" && (blank || judged[i] === true));
    return { input, a: x, b: y, same };
  });
  return { same: cases.filter((c) => c.same).length, total: cases.length, cases };
}
