/**
 * The score as three rings: structure (outer), token order (middle) and behaviour (inner),
 * each filling to its value, with the engine's score in the middle.
 */
import { motion } from "framer-motion";
import { useReducedMotion } from "./motion";
import type { Signal } from "./Legend";

export type Behaviour = { same: number; total: number } | null;

const RINGS: { signal: Signal; r: number }[] = [
  { signal: "structure", r: 64 }, { signal: "tokens", r: 49 }, { signal: "behaviour", r: 34 },
];
const show = (n: number) => n.toFixed(2);

export function describe(score: number, structure: number | null, tokens: number | null, behaviour: Behaviour) {
  if (tokens === null) return `Similarity ${show(score)}.`;
  const parts = [
    structure === null ? "Structure too small to measure" : `Structure ${show(structure)}`,
    `token order ${show(tokens)}`,
    behaviour ? `behaviour the same on ${behaviour.same} of ${behaviour.total} inputs` : "behaviour not tested",
  ];
  return `Similarity ${show(score)}. ${parts.join(", ")}.`;
}

export function ScoreRings({ score, structure, tokens, behaviour, size = 160, only, still = false }: {
  score: number; structure: number | null;
  /** null when the parts were not kept: the score alone is then drawn, as one ring. */
  tokens: number | null; behaviour: Behaviour; size?: number;
  /** A tool that measures only behaviour: one ring, and "9 of 10" in the middle. */
  only?: "behaviour";
  /** Drawn finished at once, for paper. */
  still?: boolean;
}) {
  const reduced = useReducedMotion() || still;
  const values: Record<Signal, number | null> = only ? { structure: null, tokens: null, behaviour: score }
    : tokens === null ? { structure: null, tokens: score, behaviour: null } : {
    structure, tokens, behaviour: behaviour && behaviour.total ? behaviour.same / behaviour.total : null,
  };
  return (
    <div className="rings" style={{ width: size, height: size }}>
      <svg role="img" aria-label={only && behaviour ? `The same on ${behaviour.same} of ${behaviour.total} inputs` : describe(score, structure, tokens, behaviour)} width={size} height={size} viewBox="0 0 148 148">
        <g transform="rotate(-90 74 74)">
          {RINGS.map(({ signal, r }, i) => {
            const length = 2 * Math.PI * r;
            const value = values[signal];
            const offset = length * (1 - (value ?? 0));
            const common = {
              cx: 74, cy: 74, r, fill: "none", strokeWidth: 10, strokeLinecap: "round" as const,
              className: `ring ${signal}`, "data-signal": signal, strokeDasharray: length,
            };
            return (
              <g key={signal}>
                <circle cx={74} cy={74} r={r} fill="none" strokeWidth={10} className="ring-track" />
                {value !== null && (reduced
                  ? <circle {...common} strokeDashoffset={offset} />
                  : <motion.circle {...common} initial={{ strokeDashoffset: length }} animate={{ strokeDashoffset: offset }}
                                   transition={{ duration: 0.9, delay: 0.15 * i, ease: [0.2, 0.7, 0.2, 1] }} />)}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="rings-score" aria-hidden="true">{only && behaviour ? `${behaviour.same}/${behaviour.total}` : show(score)}</div>
    </div>
  );
}
