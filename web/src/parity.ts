/** Test page for e2e/parity.spec.ts and e2e/speed.spec.ts; never part of the site. */
import corpus from "../tests/parity/corpus.json";
import { analyseClass, type Progress } from "./engine/analyse";
import type { Submission } from "./engine/types";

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
