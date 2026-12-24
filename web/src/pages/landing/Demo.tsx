/**
 * The comparison below the first screen. At first it is a picture made of real results, so that the page
 * opens fast; pressing one of its buttons puts the tool itself, with the same two programs, in its place.
 */
import { useEffect, useState } from "react";
import type { PairComparison } from "../../engine/types";
import { CROSS } from "../../tools/examples";
import { LinkedBlocks, PairResult, Progress, Working } from "../../tools/PairResult";
import { languageLabel } from "../../ui/detect";
import { StaticCode } from "../../ui/StaticCode";
import facts from "../landing.json";

type Live = typeof import("./LiveDemo").LiveDemo;
export const DEMO = facts.demo as unknown as PairComparison;

/** What the visitor asked for: to change the programs, or to see them compared. */
export type Asked = "change" | "compare";

export function Demo({ asked, onAsk }: { asked: Asked | null; onAsk(what: Asked): void }) {
  const [Live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  useEffect(() => { // not with Suspense, which would draw the picture anew and lose the focus on its button
    if (asked) import("./LiveDemo").then((m) => setLive(() => m.LiveDemo), setFailed);
  }, [asked]);
  if (failed) throw failed; // the page's own message for a download that didn't arrive
  return Live && asked ? <Live asked={asked} /> : <StillDemo waiting={asked} onAsk={onAsk} />;
}

/** `waiting`: a button was pressed, and the tool is on its way. */
function StillDemo({ waiting, onAsk }: { waiting: Asked | null; onAsk(what: Asked): void }) {
  const ask = (what: Asked) => waiting || onAsk(what);
  const { regions } = DEMO.detail!;
  return (
    <div className="workspace">
      <div className="panel flush">
        <div className="pair-editors">
          {CROSS.map((side, i) => (
            <div key={i} className="side-editor">
              <div className="side-head"><b>Program {"AB"[i]}</b><span className="lang-tag">{languageLabel(side.language)}</span></div>
              <StaticCode label={["The C++ program", "The Python program"][i]} text={side.text} marks={i ? regions[0].b : regions[0].a} />
            </div>
          ))}
        </div>
        <LinkedBlocks regions={regions} />
        <div className="actions">
          <button type="button" className="main" aria-disabled={!!waiting} onClick={() => ask("compare")}>Compare</button>
          <button type="button" aria-disabled={!!waiting} onClick={() => ask("change")}>{waiting === "change" ? "Opening the editor…" : "Change the code"}</button>
          <a className="button text" href="#/tools/cross-language">Open the full tool</a>
        </div>
      </div>
      <div className="panel">
        <Progress busy={waiting === "compare"} />
        {waiting === "compare" ? <Working two /> : <PairResult score={DEMO.score!} signals={DEMO.signals!} detail={DEMO.detail!} />}
      </div>
    </div>
  );
}
