import type { ReactNode } from "react";
import { fillNames } from "../engine/names";
import type { PairDetail, Reason } from "../engine/types";
import { type SavedTests, sameSettings } from "../tester/types";
import { Above, Bars, Blocks, Clock, Flask, Info, Label, Loop, Minus, Order, Speech, Swap } from "../ui/classIcons";
import { Code } from "../ui/icons";
import { SharedText } from "./TestResults";
import { day } from "./words";

/** A rare wrong answer these two share, from the teacher's tests. The text names no one. */
export type FromTests = { text: string; ranAt: string; changed: boolean };

export function fromTests(tests: SavedTests | null, a: string, b: string): FromTests | null {
  const results = tests?.results;
  const shared = results?.shared.find((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a));
  if (!results || !shared) return null;
  return { text: shared.text, ranAt: results.ranAt, changed: !sameSettings(results.settings, tests.settings) };
}

/** A drawing for each of the engine's reasons, by what it is about: the code, its words, the class, the time. */
const KINDS: Record<string, [drawing: ReactNode, tint: string]> = {
  regions: [<Blocks />, "violet"], helpers_expanded: [<Code />, "violet"], reordered: [<Order />, "violet"],
  cross_language: [<Swap />, "violet"], loop_form: [<Loop />, "violet"], no_effect_code: [<Minus />, "violet"],
  same_messages: [<Speech />, "pink"], same_comments: [<Speech />, "pink"], names_differ: [<Label />, "pink"], names_shared: [<Label />, "pink"],
  class_context: [<Bars />, "blue"], stands_out: [<Above />, "blue"], usual_for_class: [<Bars />, "blue"], common_ignored: [<Minus />, "blue"],
  timeline: [<Clock />, "coral"],
  passages: [<Blocks />, "violet"], quoted: [<Speech />, "pink"], disguised: [<Label />, "pink"], left_out: [<Minus />, "blue"], lengths: [<Order />, "violet"],
};
const OTHER: [ReactNode, string] = [<Info />, "violet"];

/** The engine's own words; only the names are filled in. */
export function Reasons({ detail, a, b, onPick, tested = null }: {
  detail: PairDetail; a: string; b: string; onPick?(reason: Reason): void; tested?: FromTests | null;
}) {
  const where = detail.text ? "text" : "code";
  return (
    <section className="reasons" aria-labelledby="why">
      <h2 id="why">Why these two?</h2>
      <p>{fillNames(detail.summary, a, b)}</p>
      <ul className={onPick && "to-code"}>
        {tested && (
          <li className="tint-green">
            <span className="tool-icon"><Flask /></span>
            <p>
              <strong>From your tests, run on {day(tested.ranAt)}:</strong> <SharedText text={tested.text} />
              {tested.changed && <> <em>The tests have changed since this run.</em></>}
            </p>
          </li>
        )}
        {detail.reasons.map((reason, i) => {
          const [drawing, tint] = KINDS[reason.code] ?? OTHER;
          return (
            <li key={i} className={`tint-${tint}`}>
              <span className="tool-icon">{drawing}</span>
              <p>{fillNames(reason.text, a, b)}</p>
              {onPick && (reason.a.length > 0 || reason.b.length > 0) && (
                <button type="button" className="small" aria-label={`Show in the ${where}: reason ${i + 1}`} onClick={() => onPick(reason)}>
                  Show in the {where}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
