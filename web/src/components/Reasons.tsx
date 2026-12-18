import { fillNames } from "../engine/names";
import type { PairDetail, Reason } from "../engine/types";
import { type SavedTests, sameSettings } from "../tester/types";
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

/** The engine's own words; only the names are filled in. */
export function Reasons({ detail, a, b, onPick, tested = null }: {
  detail: PairDetail; a: string; b: string; onPick?(reason: Reason): void; tested?: FromTests | null;
}) {
  return (
    <section className="reasons" aria-labelledby="why">
      <h2 id="why">Why these two?</h2>
      <p>{fillNames(detail.summary, a, b)}</p>
      <ul>
        {tested && (
          <li className="from-tests">
            <strong>From your tests, run on {day(tested.ranAt)}:</strong> <SharedText text={tested.text} />
            {tested.changed && <> <em>The tests have changed since this run.</em></>}
          </li>
        )}
        {detail.reasons.map((reason, i) => (
          <li key={i}>
            {fillNames(reason.text, a, b)}{" "}
            {onPick && (reason.a.length > 0 || reason.b.length > 0) && (
              <button type="button" className="small" aria-label={`Show in the code: reason ${i + 1}`} onClick={() => onPick(reason)}>
                Show in the code
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
