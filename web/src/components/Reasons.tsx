import { fillNames } from "../engine/names";
import type { PairDetail, Reason } from "../engine/types";

/** The engine's own words; only the names are filled in. */
export function Reasons({ detail, a, b, onPick }: {
  detail: PairDetail; a: string; b: string; onPick?(reason: Reason): void;
}) {
  return (
    <section className="reasons" aria-labelledby="why">
      <h2 id="why">Why these two?</h2>
      <p>{fillNames(detail.summary, a, b)}</p>
      <ul>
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
