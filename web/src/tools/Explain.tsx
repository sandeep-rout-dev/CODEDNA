/** Why two programs were flagged, in the engine's own words: a class's pair, or two files. */
import { useState } from "react";
import { fromTests, Reasons } from "../components/Reasons";
import { ReviewForm } from "../components/ReviewForm";
import { type Lines, pairKey } from "../engine/types";
import { PairFound } from "../pages/Pair";
import { Parts } from "../ui/Legend";
import { ScoreRings } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";
import { WithClass } from "./ClassTools";
import { CROSS } from "./examples";
import { ProgramEditors, UploadAndExample, useComparison, useTwoPrograms } from "./TwoPrograms";

export function ExplainTool({ id }: { id?: string }) {
  const [two, setTwo] = useState(false);
  return (
    <>
      <h1 className="tool-title">Explain Match</h1>
      <p className="lead text-soft">Why were these two flagged? Reasons in plain words, each with the lines it is about.</p>
      <div className="modes" role="group" aria-label="What to explain">
        <button type="button" aria-pressed={!two} onClick={() => setTwo(false)}>A pair from a class</button>
        <button type="button" aria-pressed={two} onClick={() => setTwo(true)}>Two files</button>
      </div>
      {two ? <TwoFiles /> : (
        <WithClass asked={id} path="/tools/explain">
          {({ saved, result, reviews, saveReview, tests }) => {
            const index = Math.max(0, result.pairs.findIndex((p) => p.review));
            const pair = result.pairs[index];
            if (!pair) return <State kind="empty">This class has no pairs to explain.</State>;
            const key = pairKey(pair.a, pair.b);
            return (
              <PairFound saved={saved} result={result} index={index} tested={fromTests(tests, pair.a, pair.b)} title>
                <ReviewForm key={key} review={reviews[key]} onSave={(change) => void saveReview(key, change)} />
              </PairFound>
            );
          }}
        </WithClass>
      )}
    </>
  );
}

function TwoFiles() {
  const programs = useTwoPrograms();
  const { busy, failed, result, old, run, active, marks, warnings, pick } = useComparison(programs);
  const [focus, setFocus] = useState<{ a: Lines[]; b: Lines[] } | undefined>();
  const problems = Object.entries(result?.problems ?? {});
  return (
    <div className="workspace">
      <section className="panel grow" aria-label="Input">
        <ProgramEditors programs={programs} marks={marks} warnings={warnings} active={active} focus={old ? undefined : focus}
                        onPick={(id) => { setFocus(undefined); pick(id); }} />
        <div className="actions">
          <UploadAndExample programs={programs} example={CROSS} />
          <span className="grow" />
          <button type="button" className="main" disabled={!programs.ready || busy}
                  onClick={() => { setFocus(undefined); void run(); }}>Explain</button>
        </div>
      </section>
      <section className="panel side" aria-label="Result">
        {busy ? <State kind="loading">Comparing. The first time, the engine takes a few seconds to load.</State>
          : failed ? <State kind="error">{failed}</State>
            : !result ? <State kind="empty">The reasons appear here. Nothing is uploaded: the comparison runs in this browser.</State>
              : !result.detail || result.score === null ? (
                <State kind="error">{problems.map(([side, text]) => <p key={side}>Program {side.toUpperCase()}: {text}</p>)}</State>
              ) : (
                <>
                  {old && <p className="notice">The programs have changed since. Explain again.</p>}
                  <div className="score-row">
                    <ScoreRings score={result.score} structure={result.signals!.structure} tokens={result.signals!.tokens} behaviour={null} />
                  </div>
                  <Parts signals={result.signals!} />
                  <Reasons detail={result.detail} a="A" b="B" onPick={({ a, b }) => setFocus({ a, b })} />
                </>
              )}
      </section>
    </div>
  );
}
