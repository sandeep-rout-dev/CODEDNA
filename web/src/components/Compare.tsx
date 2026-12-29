import { useEffect, useRef, useState } from "react";
import { analyseClass, EngineError, type Progress } from "../engine/analyse";
import type { ClassResult } from "../engine/types";
import { getEarlier, type SavedClass } from "../store/db";
import { Check } from "../ui/icons";
import { State } from "../ui/ToolPage";

const STAGE: Record<Progress["stage"], string> = {
  loading: "Loading the engine", reading: "Reading the submissions", comparing: "Comparing pairs",
};
const STAGES = Object.keys(STAGE) as Progress["stage"][];
const STARTS = [0, 0.05, 0.2, 1]; // how much of the strand is filled when a stage starts: comparing takes longest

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
    const work = async () => {
      const earlier = saved.earlier?.length ? await getEarlier(saved) : [];
      stop.signal.throwIfAborted();
      return analyseClass(saved.submissions, saved.starter, { onProgress: setProgress, signal: stop.signal, kind: saved.kind, ...(earlier.length && { earlier }) });
    };
    work().then(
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
      <State kind="error">
        <p>{problem}</p>
        <p>Your class is still here. The <a href="#/class/sample">sample class</a> works without the engine.</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </State>
    );
  const { stage, done: at, total } = progress;
  const now = STAGES.indexOf(stage);
  const part = stage === "loading" ? 0 : at / Math.max(total, 1);
  return (
    <section className="panel comparing-class" aria-label="Progress">
      <Strand filled={STARTS[now] + part * (STARTS[now + 1] - STARTS[now])} />
      <p className="stage-now"><strong>{STAGE[stage]}</strong>{stage !== "loading" && `: ${at.toLocaleString("en")} of ${total.toLocaleString("en")}`}</p>
      <progress aria-label={STAGE[stage]} value={at} max={Math.max(total, 1)} />
      <ol className="stages" aria-hidden="true">{/* the line above says it to screen readers */}
        {STAGES.map((s, i) => <li key={s} className={i < now ? "past" : i === now ? "now" : undefined}><span>{i < now ? <Check size={14} /> : i + 1}</span>{STAGE[s]}</li>)}
      </ol>
      <p className="quiet">Everything runs on this computer. Keep this tab open until it finishes.</p>
      <button type="button" onClick={onCancel}>Stop</button>
    </section>
  );
}

const RUNGS = 29;
const TINTS = ["violet", "teal", "amber", "pink", "green", "blue"];
const wave = (x: number, side: number) => 40 + side * 30 * Math.sin(x / 32);
const side = (which: number) => `M${Array.from({ length: 81 }, (_, i) => `${i * 6} ${wave(i * 6, which).toFixed(1)}`).join("L")}`;

/** A strand of DNA whose steps take their colours as the class is compared. It moves only when the work does. */
function Strand({ filled }: { filled: number }) {
  return (
    <svg className="strand-bar" viewBox="-4 0 488 80" aria-hidden="true">
      {Array.from({ length: RUNGS }, (_, i) => {
        const x = 16 + i * 16;
        const [top, bottom] = [wave(x, 1), wave(x, -1)];
        if (Math.abs(top - bottom) < 14) return null; // where the two sides cross
        return <path key={i} className={i / RUNGS < filled ? `tint-${TINTS[i % 6]} on` : undefined} d={`M${x} ${top}V${bottom}`} />;
      })}
      <path className="edge-line tint-teal" d={side(-1)} /><path className="edge-line tint-violet" d={side(1)} />
    </svg>
  );
}
