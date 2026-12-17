/** Test page for the parity, speed and seal tests in e2e; never part of the site. */
import corpus from "../tests/parity/corpus.json";
import { analyseClass, type Progress } from "./engine/analyse";
import type { Submission } from "./engine/types";
import { MAX_OUTPUT, Seal } from "./tester/seal";
import type { RawCase } from "./tester/types";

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
  const cases: RawCase[] = [];
  const empty = { output: "", detail: "", path: null, line: null };
  const request = JSON.stringify({
    files: Object.entries(files).map(([path, text]) => ({ path, text })),
    main: "main.py", kind: "program", tests, outputLimit: MAX_OUTPUT,
  });
  let timer = 0;
  let ended = false;
  await new Promise<void>((done) => {
    const limit = () => {
      cases.push({ status: "timeout", ...empty });
      done();
    };
    seal
      .run(request, (message) => {
        clearTimeout(timer);
        if ("start" in message) timer = window.setTimeout(limit, seconds * 1000);
        else if ("case" in message) {
          const { case: _, ...result } = message;
          cases.push(result);
          if (result.status === "output_limit") done(); // it may catch everything and go on printing
        }
      })
      .catch(() => ended || cases.push({ status: "error", ...empty, detail: "Python stopped working" }))
      .finally(done);
  });
  clearTimeout(timer);
  ended = true;
  seal.end();
  return cases;
}

Object.assign(window, { sealed });
