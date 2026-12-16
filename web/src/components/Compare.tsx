import { useEffect, useRef, useState } from "react";
import { analyseClass, EngineError, type Progress } from "../engine/analyse";
import type { ClassResult } from "../engine/types";
import type { SavedClass } from "../store/db";

const STAGE: Record<Progress["stage"], string> = {
  loading: "Loading the engine", reading: "Reading the code", comparing: "Comparing pairs",
};

/** Compares a class, with progress. The class itself is already saved. */
export function Compare({ saved, onDone, onCancel }: {
  saved: SavedClass; onDone(result: ClassResult): void; onCancel(): void;
}) {
  const [progress, setProgress] = useState<Progress>({ stage: "loading", done: 0, total: 1 });
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const stop = new AbortController();
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    const quiet = () => window.removeEventListener("beforeunload", warn);
    window.addEventListener("beforeunload", warn);
    setProblem(null);
    analyseClass(saved.submissions, saved.starter, { onProgress: setProgress, signal: stop.signal }).then(
      (result) => {
        quiet();
        if (!stop.signal.aborted) done.current(result);
      },
      (error) => {
        quiet();
        if (stop.signal.aborted) return;
        console.error(error);
        setProblem(error instanceof EngineError ? error.message : "The comparison stopped unexpectedly.");
      },
    );
    return () => {
      quiet();
      stop.abort();
    };
  }, [saved.id, attempt]);

  if (problem)
    return (
      <div className="notice bad" role="alert">
        <p>{problem}</p>
        <p>Your class is saved, so nothing is lost. The <a href="#/class/sample">sample class</a> works without the engine.</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </div>
    );
  const { stage, done: at, total } = progress;
  return (
    <section className="card" aria-label="Progress">
      <p><strong>{STAGE[stage]}</strong>{stage !== "loading" && `: ${at.toLocaleString("en")} of ${total.toLocaleString("en")}`}</p>
      <progress aria-label={STAGE[stage]} value={at} max={Math.max(total, 1)} />
      <p className="quiet">Everything runs on this computer. Keep this tab open until it finishes.</p>
      <button type="button" onClick={onCancel}>Stop</button>
    </section>
  );
}
