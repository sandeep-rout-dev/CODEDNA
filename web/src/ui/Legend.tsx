import type { Signals } from "../engine/types";
import type { Behaviour } from "./ScoreRings";

export type Signal = "structure" | "tokens" | "behaviour";

export function Legend({ items }: { items: { signal: Signal; label: string; value: string }[] }) {
  return (
    <ul className="legend">
      {items.map((item) => (
        <li key={item.signal}>
          <span className={`dot ${item.signal}`} aria-hidden="true" />
          <span className="name">{item.label}</span>
          <b>{item.value}</b>
        </li>
      ))}
    </ul>
  );
}

/** The legend before anything was compared. */
export function NoParts({ behaviour = false }: { behaviour?: boolean }) {
  return (
    <Legend items={[
      { signal: "structure", label: "Structure", value: "–" }, { signal: "tokens", label: "Token order", value: "–" },
      ...(behaviour ? [{ signal: "behaviour" as const, label: "Behaviour, not part of the score", value: "–" }] : []),
    ]} />
  );
}

/** The parts of a score, in the colours of the rings, and what shared text put on top of them. */
export function Parts({ signals, behaviour }: {
  signals: Signals;
  /** null: could be tested here, but wasn't. Left out: this page doesn't test it. */
  behaviour?: Behaviour;
}) {
  return (
    <>
      <Legend items={[
        { signal: "structure", label: "Structure", value: signals.structure?.toFixed(2) ?? "too small" },
        { signal: "tokens", label: "Token order", value: signals.tokens.toFixed(2) },
        ...(behaviour === undefined ? [] : [{ signal: "behaviour" as const, label: "Behaviour, not part of the score",
                                             value: behaviour ? `${behaviour.same} of ${behaviour.total} same` : "not tested" }]),
      ]} />
      {signals.added >= 0.005 && <p className="quiet">{`Shared comments or messages added ${signals.added.toFixed(2)} to the score.`}</p>}
    </>
  );
}
