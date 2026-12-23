/** What comparing two programs found, for every tool that does it: the level in words, the rings, their parts and why. */
import type { ReactNode } from "react";
import { fillNames } from "../engine/names";
import type { PairDetail, Signals } from "../engine/types";
import { NoParts, Parts } from "../ui/Legend";
import { type Behaviour, EmptyRings, ScoreRings } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";

const SIZE = 190;

/** The engine's summary starts with the level: "High similarity (0.81) between ...". */
export const levelOf = (summary: string) => summary.split(" (")[0];

export function ResultHead({ summary }: { summary?: string }) {
  return <p className="result-head">Result {summary && <span className="level">{levelOf(summary)}</span>}</p>;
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

export function Working({ two = false }: { two?: boolean }) {
  return (
    <div className="result">
      <ResultHead />
      <EmptyRings size={SIZE} two={two} working />
      <State kind="loading">Comparing. The first time, the engine takes a few seconds to load.</State>
    </div>
  );
}

export function PairResult({ score, signals, detail, behaviour, old = false, children }: {
  score: number; signals: Signals; detail: PairDetail;
  /** null: could be tested here, but wasn't. Left out: this page doesn't test it. */
  behaviour?: Behaviour;
  /** The programs have changed since. */
  old?: boolean;
  /** The reasons, where a page shows them in its own way. */
  children?: ReactNode;
}) {
  return (
    <div className="result">
      <ResultHead summary={detail.summary} />
      {old && <p className="notice">The programs have changed since. Compare again.</p>}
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
