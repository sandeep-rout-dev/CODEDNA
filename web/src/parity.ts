/** Test page for the parity, speed and seal tests in e2e; never part of the site. */
import corpus from "../tests/parity/corpus.json";
import { analyseClass, type Progress } from "./engine/analyse";
import type { Submission } from "./engine/types";
import { MAX_OUTPUT, Seal } from "./tester/seal";
import { runProgram, runTests } from "./tester/runTests";
import type { TestSettings } from "./tester/types";

async function runClass(submissions: Submission[], workers: number) {
  const marks: Record<string, number> = {};
  const started = performance.now();
  const onProgress = ({ stage }: Progress) => void (marks[stage] ??= performance.now() - started);
  const result = await analyseClass(submissions, [], {
    onProgress, workers, signal: new AbortController().signal,
  });
  return { result, loading: marks.reading, total: performance.now() - started };
}

Object.assign(window, {
  runParity: async () => (await runClass(corpus as Submission[], 3)).result,
  runClass,
});

/** One program in the sealed area, for e2e/seal.spec.ts. */
async function sealed(files: Record<string, string>, tests: string[], seconds = 10) {
  const seal = await Seal.start();
  const request = JSON.stringify({
    files: Object.entries(files).map(([path, text]) => ({ path, text })),
    main: "main.py", kind: "program", tests, outputLimit: MAX_OUTPUT,
  });
  const cases = await runProgram(seal, request, tests.length, seconds);
  seal.end();
  return cases;
}

const testClass = (submissions: Submission[], settings: TestSettings) =>
  runTests(submissions, settings, { onProgress() {}, signal: new AbortController().signal });

Object.assign(window, { sealed, testClass });
