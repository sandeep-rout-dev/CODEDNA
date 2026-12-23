/** The front page's demo once it is used: the Cross-Language Check's own parts, filled in and ready to run. */
import { useEffect, useRef } from "react";
import { warmUp } from "../../engine/pool";
import { CROSS } from "../../tools/examples";
import { LinkedBlocks, NothingYet, PairResult, Progress, Working } from "../../tools/PairResult";
import { ProgramEditors, useComparison, useTwoPrograms } from "../../tools/TwoPrograms";
import { State } from "../../ui/ToolPage";
import { type Asked, DEMO } from "./Demo";

export function LiveDemo({ asked }: { asked: Asked }) {
  const programs = useTwoPrograms("cpp", "python", CROSS);
  const { busy, failed, result, regions, old, run, active, marks, warnings, pick } = useComparison(programs, DEMO);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asked === "change") return warmUp();
    button.current!.focus({ preventScroll: true }); // the button that was pressed is gone: this one took its place
    void run();
  }, []);
  const problem = failed ?? Object.values(result?.problems ?? {})[0];
  return (
    <div className="workspace">
      <section className="panel flush" aria-label="Input">
        <ProgramEditors programs={programs} marks={marks} warnings={warnings} active={active} onPick={pick} startIn={asked === "change"} />
        {!old && <LinkedBlocks regions={regions} />}
        <div className="actions">
          <button type="button" className="main" ref={button} disabled={!programs.ready} aria-disabled={busy} onClick={() => busy || void run()}>Compare</button>
          <a className="button text" href="#/tools/cross-language">Open the full tool</a>
        </div>
      </section>
      <section className="panel" aria-label="Result">
        <Progress busy={busy} found={result} />
        {busy ? <Working two />
          : problem ? <State kind="error">{problem}</State>
            : result?.signals && result.detail && result.score !== null
              ? <PairResult score={result.score} signals={result.signals} detail={result.detail} old={old} />
              : <NothingYet two>Press Compare to see what these two share.</NothingYet>}
      </section>
    </div>
  );
}
