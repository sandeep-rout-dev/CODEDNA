/** The landing page's demo: the Cross-Language Check's own parts, filled in and ready to run. */
import { useEffect } from "react";
import { fillNames } from "../engine/names";
import { warmUp } from "../engine/pool";
import { Legend } from "../ui/Legend";
import { ScoreRings } from "../ui/ScoreRings";
import { State } from "../ui/ToolPage";
import { CROSS } from "./examples";
import { ProgramEditors, useComparison, useTwoPrograms } from "./TwoPrograms";

export function LiveDemo() {
  const programs = useTwoPrograms("cpp", "python");
  const { busy, failed, result, old, run, active, marks, warnings, pick } = useComparison(programs);
  useEffect(() => {
    programs.fill(CROSS);
    warmUp();
  }, []);
  const problem = failed ?? Object.values(result?.problems ?? {})[0];
  return (
    <div className="workspace">
      <div className="panel grow">
        <ProgramEditors programs={programs} marks={marks} warnings={warnings} active={active} onPick={pick} />
        <div className="actions">
          <a href="#/tools/cross-language">Open the full tool</a>
          <span className="grow" />
          <button type="button" className="main" disabled={!programs.ready || busy} onClick={() => void run()}>Compare</button>
        </div>
      </div>
      <div className="panel side">
        {busy ? <State kind="loading">Comparing. The engine takes a few seconds to load the first time.</State>
          : problem ? <State kind="error">{problem}</State>
            : result?.signals && result.detail && result.score !== null ? (
              <>
                {old && <p className="notice">The programs have changed since. Compare again.</p>}
                <div className="score-row">
                  <ScoreRings score={result.score} structure={result.signals.structure} tokens={result.signals.tokens} behaviour={null} />
                  <p className="summary">{fillNames(result.detail.summary, "A", "B")}</p>
                </div>
                <Legend items={[
                  { signal: "structure", label: "Structure", value: result.signals.structure?.toFixed(2) ?? "too small" },
                  { signal: "tokens", label: "Token order", value: result.signals.tokens.toFixed(2) }]} />
              </>
            ) : <State kind="empty">Press Compare. Then rename things, reorder lines, or paste your own.</State>}
      </div>
    </div>
  );
}
