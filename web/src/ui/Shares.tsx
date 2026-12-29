/** The score of two essays: how much of each is also in the other. */
import type { TextFacts } from "../engine/types";
import { useReducedMotion } from "./motion";
import { Drawing } from "./ScoreRings";

const percent = (share: number) => `${Math.round(share * 100)}%`;

export function ShareRings({ score, shares, a = "A", b = "B", size = 190, still = false }: {
  score: number; shares?: TextFacts["shares"]; a?: string; b?: string; size?: number; still?: boolean;
}) {
  const reduced = useReducedMotion() || still;
  const label = `Similarity ${score.toFixed(2)}.${shares ? ` ${percent(shares[0])} of ${a} is also in ${b}, and ${percent(shares[1])} of ${b} is also in ${a}.` : ""}`;
  return (
    <Drawing size={size} label={label} still={reduced}
             rings={shares ? [{ signal: "structure", value: shares[0] }, { signal: "tokens", value: shares[1] }] : [{ signal: "tokens", value: score }]}>
      {score.toFixed(2)}{size > 140 && <small>out of 1</small>}
    </Drawing>
  );
}

export function ShareParts({ facts, a = "A", b = "B", passages }: { facts?: TextFacts; a?: string; b?: string; passages?: number }) {
  const rows: [string, string, string][] = [
    ["structure", `Of ${a}, also in ${b}`, facts ? percent(facts.shares[0]) : "–"], ["tokens", `Of ${b}, also in ${a}`, facts ? percent(facts.shares[1]) : "–"],
  ];
  return (
    <>
      <ul className="legend">
        {rows.map(([signal, name, value]) => <li key={signal}><span className={`dot ${signal}`} aria-hidden="true" /><span className="name">{name}</span><b>{value}</b></li>)}
      </ul>
      {facts && passages !== undefined && (
        <p className="quiet">{`${passages === 1 ? "1 passage matches" : `${passages} passages match`}${facts.quoted.length ? `, and ${facts.quoted.length} more ${facts.quoted.length === 1 ? "is" : "are"} in quotation marks` : ""}.`}</p>
      )}
    </>
  );
}
