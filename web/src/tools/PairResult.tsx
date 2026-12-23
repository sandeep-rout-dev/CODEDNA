/** What comparing two programs found, for every tool that does it: the level in words, the rings, their parts and why. */
import { type ReactNode, useEffect, useId, useRef } from "react";
import { fillNames } from "../engine/names";
import type { Lines, PairDetail, Signals } from "../engine/types";
import { NoParts, Parts } from "../ui/Legend";
import { useReducedMotion } from "../ui/motion";
import { type Behaviour, EmptyRings, ScoreRings } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";

const SIZE = 190;

/** The engine's summary starts with the level: "High similarity (0.81) between ...". */
export const levelOf = (summary: string) => summary.split(" (")[0];

export function ResultHead({ summary }: { summary?: string }) {
  return <p className="result-head">Result {summary && <span className="level">{levelOf(summary)}</span>}</p>;
}

const range = ([first, last]: Lines) => (first === last ? `line ${first}` : `lines ${first}–${last}`);
const ranges = (lines: Lines[]) => lines.map(range).join(", ");

/** Which lines of A go with which lines of B, in the colours they have in the code. */
export function LinkedBlocks({ regions }: { regions: PairDetail["regions"] }) {
  const id = useId();
  if (!regions.length) return null;
  return (
    <div className="linked-blocks">
      <h2 id={id}>Linked blocks</h2>
      <ul className="linked" aria-labelledby={id}>
        {regions.map((r, i) => (
          <li key={i} className={`r${i % 6}`}><span className="number-tag" aria-hidden="true">{i + 1}</span>A {ranges(r.a)} ↔ B {ranges(r.b)}</li>
        ))}
      </ul>
    </div>
  );
}

/** Before a comparison. `two`: this page can't test behaviour. */
export function NothingYet({ two = false, children }: { two?: boolean; children: ReactNode }) {
  return (
    <div className="result">
      <ResultHead />
      <EmptyRings size={SIZE} two={two} />
      <NoParts behaviour={!two} />
      <p className="quiet">{children}</p>
    </div>
  );
}

/** Stays in the result panel. It tells a screen reader that the comparison is done, and brings the panel into view
 *  when it starts, because on a phone the result is far below the button. */
export function Progress({ busy, found }: { busy: boolean; found?: { score: number | null; detail: PairDetail | null } | null }) {
  const here = useRef<HTMLParagraphElement>(null);
  const started = useRef(false);
  const reduced = useReducedMotion();
  if (busy) started.current = true;
  useEffect(() => {
    const panel = here.current!.parentElement!;
    if (busy && panel.getBoundingClientRect().top > window.innerHeight * 0.6)
      panel.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [busy]);
  return (
    <p className="sr-text" role="status" ref={here}>
      {started.current && !busy && found?.detail && found.score !== null && `Done. ${levelOf(found.detail.summary)}: ${found.score.toFixed(2)} out of 1.`}
    </p>
  );
}

export function Working({ two = false }: { two?: boolean }) {
  return (
    <div className="result">
      <ResultHead />
      <EmptyRings size={SIZE} two={two} working />
      <State kind="loading">Comparing. The first time, the engine takes a few seconds to load.</State>
    </div>
  );
}

export function PairResult({ score, signals, detail, behaviour, old = false, again = "Compare", children }: {
  score: number; signals: Signals; detail: PairDetail;
  /** null: could be tested here, but wasn't. Left out: this page doesn't test it. */
  behaviour?: Behaviour;
  /** The programs have changed since. */
  old?: boolean;
  /** The name of the button that runs it again. */
  again?: string;
  /** The reasons, where a page shows them in its own way. */
  children?: ReactNode;
}) {
  return (
    <div className="result">
      <ResultHead summary={detail.summary} />
      {old && <p className="notice">{`The programs have changed since. ${again} again.`}</p>}
      <ScoreRings score={score} structure={signals.structure} tokens={signals.tokens} behaviour={behaviour ?? null}
                  size={SIZE} two={behaviour === undefined} />
      <Parts signals={signals} behaviour={behaviour} />
      {children ?? (
        <>
          <h2>Why these two?</h2>
          <ul className="reasons-list">
            {detail.reasons.map((reason, i) => <li key={i}>{fillNames(reason.text, "A", "B")}</li>)}
          </ul>
        </>
      )}
      <p className="quiet">A score describes similarity in structure. A person decides what it means.</p>
    </div>
  );
}
