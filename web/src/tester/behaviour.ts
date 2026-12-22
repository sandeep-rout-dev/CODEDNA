/**
 * Do two programs behave alike? Both run on the same inputs in the sealed area, then B's
 * answers are judged against A's by the engine, as the Code Tester judges a class: line-end
 * spaces never matter and numbers are compared as numbers.
 */
import type { SourceFile } from "../engine/types";
import { judgeRuns, runTests } from "./runTests";
import type { JudgedCase, RawCase, TestSettings } from "./types";

/**
 * "words": the numbers are the same and only the words around them differ, which can be another
 * message or the opposite answer ("3 is odd", "3 is even"), so a person has to say.
 * "failed": both stopped with an error, which is not agreement.
 */
export type Outcome = "same" | "words" | "different" | "failed";
export type BehaviourCase = { input: string; a: JudgedCase; b: JudgedCase; outcome: Outcome };

type Options = {
  signal: AbortSignal;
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
  a: SourceFile[], b: SourceFile[], inputs: string[], { signal, onProgress = () => {}, run = runTests, judge = judgeRuns }: Options,
): Promise<BehaviourCase[]> {
  const results = await run(
    [{ name: "A", files: a, submittedAt: null }, { name: "B", files: b, submittedAt: null }],
    settingsFor(inputs, inputs.map(() => null)), { signal, onProgress },
  );
  for (const name of ["A", "B"])
    if (results.notRun[name]) throw new Error(`Program ${name} could not be run: ${results.notRun[name]}`);
  const [one, two] = ["A", "B"].map((name) => results.students.find((s) => s.name === name)!.cases);
  const answers = one.map((c) => c.output);
  const runs = [{ name: "B", main: b[0].path, cases: two.map(raw) }];
  const exact = await judge(settingsFor(inputs, answers), runs);
  const numbers = await judge(settingsFor(inputs, answers, true), runs);
  return inputs.map((input, i): BehaviourCase => {
    const [x, y] = [one[i], two[i]];
    const outcome = (): Outcome => {
      if (x.status !== "ok" && y.status !== "ok") return "failed";
      if (x.status !== "ok" || y.status !== "ok") return "different";
      if (exact[i] || (!x.output.trim() && !y.output.trim())) return "same";
      return numbers[i] && /\d/.test(x.output) && /\d/.test(y.output) ? "words" : "different";
    };
    return { input, a: x, b: y, outcome: outcome() };
  });
}
