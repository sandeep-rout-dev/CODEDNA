/**
 * The comparison under the headline. At first it is a picture made of real results, so that the page
 * opens fast; pressing one of its buttons puts the tool itself, with the same two programs, in its place.
 */
import { lazy, Suspense } from "react";
import type { PairComparison } from "../../engine/types";
import { CROSS } from "../../tools/examples";
import { LinkedBlocks, PairResult } from "../../tools/PairResult";
import { languageLabel } from "../../ui/detect";
import { StaticCode } from "../../ui/StaticCode";
import facts from "../landing.json";

const LiveDemo = lazy(() => import("./LiveDemo").then((m) => ({ default: m.LiveDemo })));
export const DEMO = facts.demo as unknown as PairComparison;

/** What the visitor asked for: to change the programs, or to see them compared. */
export type Asked = "change" | "compare";

export function Demo({ asked, onAsk }: { asked: Asked | null; onAsk(what: Asked): void }) {
  const still = <StillDemo onAsk={onAsk} />;
  return asked ? <Suspense fallback={still}><LiveDemo asked={asked} /></Suspense> : still;
}

function StillDemo({ onAsk }: { onAsk(what: Asked): void }) {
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
          <button type="button" className="main" onClick={() => onAsk("compare")}>Compare</button>
          <button type="button" onClick={() => onAsk("change")}>Change the code</button>
          <a className="button text" href="#/tools/cross-language">Open the full tool</a>
        </div>
      </div>
      <div className="panel"><PairResult score={DEMO.score!} signals={DEMO.signals!} detail={DEMO.detail!} /></div>
    </div>
  );
}
