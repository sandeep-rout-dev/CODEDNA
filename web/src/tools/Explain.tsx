/** Why two programs were flagged, in the engine's own words: a class's pair, or two files. */
import { useId, useState } from "react";
import { fromTests, Reasons } from "../components/Reasons";
import { ReviewForm } from "../components/ReviewForm";
import { type Lines, pairKey } from "../engine/types";
import { PairFound } from "../pages/Pair";
import { State, ToolHead } from "../ui/ToolPage";
import { Instead, WithClass } from "./ClassTools";
import { CROSS } from "./examples";
import { LinkedBlocks, NothingYet, PairResult, Working } from "./PairResult";
import { ProgramEditors, UploadAndExample, useComparison, useTwoPrograms } from "./TwoPrograms";

export function ExplainTool({ id }: { id?: string }) {
  const [two, setTwo] = useState(false);
  return (
    <>
      <ToolHead title="Explain Match" subtitle="Why were these two flagged? Reasons in plain words, each with the lines it is about.">
        <div className="modes" role="group" aria-label="What to explain">
          <button type="button" aria-pressed={!two} onClick={() => setTwo(false)}>A pair from a class</button>
          <button type="button" aria-pressed={two} onClick={() => setTwo(true)}>Two files</button>
        </div>
      </ToolHead>
      {two ? <TwoFiles /> : (
        <WithClass asked={id} path="/tools/explain">
          {({ saved, result, reviews, saveReview, tests }) => {
            const index = Math.max(0, result.pairs.findIndex((p) => p.review));
            const pair = result.pairs[index];
            if (!pair) return <Instead><p>This class has no pairs to explain.</p></Instead>;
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
  const { busy, failed, result, regions, old, run, active, marks, warnings, pick } = useComparison(programs);
  const [focus, setFocus] = useState<{ a: Lines[]; b: Lines[] } | undefined>();
  const why = useId();
  const problems = Object.entries(result?.problems ?? {});
  return (
    <div className="workspace">
      <section className="panel flush" aria-label="Input">
        <div className="in-view">
          <ProgramEditors programs={programs} marks={marks} warnings={warnings} active={active} focus={old ? undefined : focus}
                          onPick={(id) => { setFocus(undefined); pick(id); }} />
          {!old && <LinkedBlocks regions={regions} />}
          <div className="actions">
            <button type="button" className="main" disabled={!programs.ready || busy} aria-describedby={programs.ready ? undefined : why}
                    onClick={() => { setFocus(undefined); void run(); }}>Explain</button>
            <UploadAndExample programs={programs} example={CROSS} />
            {!programs.ready && <p className="quiet" id={why}>Paste or upload both programs first.</p>}
          </div>
        </div>
      </section>
      <section className="panel" aria-label="Result">
        {busy ? <Working two />
          : failed ? <State kind="error">{failed}</State>
            : !result ? <NothingYet two>The reasons appear here. Nothing is uploaded: the comparison runs in this browser.</NothingYet>
              : !result.detail || !result.signals || result.score === null ? (
                <State kind="error">{problems.map(([side, text]) => <p key={side}>Program {side.toUpperCase()}: {text}</p>)}</State>
              ) : (
                <>
                  {old && <p className="notice">The programs have changed since. Explain again.</p>}
                  <PairResult score={result.score} signals={result.signals} detail={result.detail}>
                    <Reasons detail={result.detail} a="A" b="B" onPick={({ a, b }) => setFocus({ a, b })} />
                  </PairResult>
                </>
              )}
      </section>
    </div>
  );
}
