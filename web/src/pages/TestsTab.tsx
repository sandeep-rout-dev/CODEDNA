/** The Tests tab of a class: write tests, run the class's programs on them, see what they did. */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { TestEditor } from "../components/TestEditor";
import { TestResults } from "../components/TestResults";
import type { ClassResult, Submission } from "../engine/types";
import { checkTests, chooseFile, runTests, TesterError } from "../tester/runTests";
import type { SavedTests, TestSettings } from "../tester/types";

export const NEW_SETTINGS: TestSettings = {
  kind: "program", tests: [], tolerance: 0.01, numbersOnly: false, seconds: 5, main: {},
};

export type TestRun = {
  progress: { done: number; total: number } | null; // null when nothing runs
  failed: string | null;
  start(submissions: Submission[], settings: TestSettings): void;
  stop(): void;
};

/**
 * Runs a class's tests. It lives as long as the class page, so looking at another tab
 * doesn't stop it; leaving the page stops it and nothing is saved.
 */
export function useTestRun(latest: () => SavedTests | null, save: (tests: SavedTests) => void): TestRun {
  const [progress, setProgress] = useState<TestRun["progress"]>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const left = useRef(false);

  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
      controller.current?.abort();
    };
  }, []);

  const running = progress !== null;
  useEffect(() => {
    if (!running) return;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = ""; // older browsers
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [running]);

  const start = useCallback((submissions: Submission[], settings: TestSettings) => {
    if (controller.current) return;
    const stopper = new AbortController();
    controller.current = stopper;
    setFailed(null);
    setProgress({ done: 0, total: 0 });
    void (async () => {
      try {
        const results = await runTests(submissions, settings, {
          signal: stopper.signal,
          onProgress: (done, total) => !left.current && setProgress({ done, total }),
        });
        if (left.current) return;
        save({ settings: latest()?.settings ?? settings, results });
      } catch (error) {
        if (!left.current)
          setFailed(error instanceof TesterError ? error.message : "The tests could not be run. Try again.");
      } finally {
        controller.current = null;
        if (!left.current) setProgress(null);
      }
    })();
  }, [latest, save]);

  const stop = useCallback(() => controller.current?.abort(), []);
  return { progress, failed, start, stop };
}

/** Problems are only possible in calls, and in expected answers when numbers alone are compared. */
const worthChecking = (s: TestSettings) =>
  s.tests.length > 0 && (s.kind === "function" || (s.numbersOnly && s.tests.some((t) => t.expected !== null)));

function useProblems(settings: TestSettings) {
  const [problems, setProblems] = useState(new Map<number, string>());
  useEffect(() => {
    if (!worthChecking(settings)) {
      setProblems(new Map());
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      checkTests(settings).then(
        (found) => current && setProblems(new Map(found.map((p) => [p.test, p.message]))),
        () => current && setProblems(new Map()), // the engine is checked again before running
      );
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [settings]);
  return [problems, setProblems] as const;
}

/** The same tests, compared field by field: saved files may list them in another order. */
export function sameSettings(a: TestSettings, b: TestSettings) {
  const main = (s: TestSettings) => JSON.stringify(Object.entries(s.main).sort());
  return a.kind === b.kind && a.tolerance === b.tolerance && a.numbersOnly === b.numbersOnly && a.seconds === b.seconds
    && main(a) === main(b) && a.tests.length === b.tests.length
    && a.tests.every((t, i) => t.input === b.tests[i].input && t.expected === b.tests[i].expected);
}

export function TestsTab({ id, submissions, result, tests, onChange, run }: {
  id: string; submissions: Submission[]; result: ClassResult;
  tests: SavedTests | null; onChange(tests: SavedTests): void; run: TestRun;
}) {
  const base = useId();
  const settings = tests?.settings ?? NEW_SETTINGS;
  const results = tests?.results ?? null;
  const [problems, setProblems] = useProblems(settings);
  const change = (next: TestSettings) => onChange({ settings: next, results });

  const chosen = submissions.map((s) => ({ name: s.name, chosen: chooseFile(s, settings.main[s.name]) }));
  const unclear = submissions.flatMap((s) => {
    const found = chooseFile(s);
    return "choose" in found ? [{ name: s.name, paths: found.choose }] : [];
  });
  const python = chosen.some(({ chosen: c }) => !("notRun" in c));
  const running = run.progress !== null;

  const why = !python ? "Nobody in this class used Python, the only language that can be run here."
    : !settings.tests.length ? "Add a test first."
      : problems.size ? "Correct the tests marked above first." : null;

  const press = async () => {
    if (worthChecking(settings)) {
      try {
        const found = await checkTests(settings);
        if (found.length) return setProblems(new Map(found.map((p) => [p.test, p.message])));
      } catch {
        // the run reports an engine that can't load
      }
    }
    run.start(submissions, settings);
  };

  return (
    <>
      <fieldset className="plain" disabled={running}>
        <legend className="hidden">Tests</legend>
        <TestEditor settings={settings} onChange={change} problems={problems} />
        {unclear.length > 0 && (
          <div className="picks">
            <p>Some students have several Python files, and it isn't clear which one starts the program.</p>
            {unclear.map(({ name, paths }) => (
              <label key={name}>Which file starts {name}'s program?{" "}
                <select value={settings.main[name] ?? ""} onChange={(e) => {
                  const main = { ...settings.main };
                  if (e.target.value) main[name] = e.target.value;
                  else delete main[name];
                  change({ ...settings, main });
                }}>
                  <option value="">Not chosen: not run</option>
                  {paths.map((path) => <option key={path} value={path}>{path}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {!results && !running && (
        <p className="notice">
          This runs your students' programs on this computer, in a sealed part of the browser. They can't reach your
          files, saved classes or the internet.
        </p>
      )}
      {run.failed && <p className="notice bad" role="alert">{run.failed}</p>}
      {running ? (
        <div className="running">
          <p role="status">{run.progress!.total ? `${run.progress!.done} of ${run.progress!.total} programs tested` : "Starting Python…"}</p>
          <progress max={run.progress!.total || 1} value={run.progress!.done} aria-hidden="true" />
          <button type="button" onClick={run.stop}>Stop</button>
        </div>
      ) : (
        <div className="actions">
          <button type="button" className="main" disabled={why !== null} aria-describedby={why ? `${base}-why` : undefined}
                  onClick={() => void press()}>Run tests</button>
          {why && <p className="quiet" id={`${base}-why`}>{why}</p>}
        </div>
      )}

      {results && (
        <>
          {!sameSettings(results.settings, settings) && (
            <p className="notice">The tests have changed since this run. Run them again.</p>
          )}
          <TestResults id={id} results={results} result={result} />
        </>
      )}
    </>
  );
}
