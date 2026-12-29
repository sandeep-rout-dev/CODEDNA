/**
 * The score as rings: structure (outer), token order and, where it can be tested, behaviour (inner),
 * each filling to its value, with the engine's score in the middle.
 */
import { motion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { useReducedMotion } from "./motion";
import type { Signal } from "./Legend";

export type Behaviour = { same: number; total: number } | null;

const RADII = [67, 52, 37]; // from the outside in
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

export function ScoreRings({ score, structure, tokens, behaviour, size = 176, only, still = false, two = false }: {
  score: number; structure: number | null;
  /** null when the parts were not kept: the score alone is then drawn, as one ring. */
  tokens: number | null; behaviour: Behaviour; size?: number;
  /** A tool that measures only behaviour: one ring, and "9 of 10" in the middle. */
  only?: "behaviour";
  /** Drawn finished at once, for paper. */
  still?: boolean;
  /** No ring for behaviour, on pages that can't test it. */
  two?: boolean;
}) {
  const reduced = useReducedMotion() || still;
  const rings: { signal: Signal; value: number | null }[] = only ? [{ signal: "behaviour", value: score }]
    : tokens === null ? [{ signal: "tokens", value: score }]
      : [{ signal: "structure", value: structure }, { signal: "tokens", value: tokens },
         ...(two ? [] : [{ signal: "behaviour" as const, value: behaviour && behaviour.total ? behaviour.same / behaviour.total : null }])];
  return (
    <Drawing size={size} rings={rings} still={reduced}
             label={only && behaviour ? `The same on ${behaviour.same} of ${behaviour.total} inputs` : describe(score, structure, tokens, behaviour)}>
      {only && behaviour ? `${behaviour.same}/${behaviour.total}` : show(score)}
      {rings.length < 3 && size > 140 && !only && <small>out of 1</small>}
    </Drawing>
  );
}

/** The rings before anything was compared, so that the visitor sees what will come; or turning, while it is. */
export function EmptyRings({ size = 176, two = false, only, working = false }: { size?: number; two?: boolean; only?: Signal; working?: boolean }) {
  const signals: Signal[] = only ? [only] : two ? ["structure", "tokens"] : ["structure", "tokens", "behaviour"];
  return <Drawing size={size} rings={signals.map((signal) => ({ signal, value: working ? 0.2 : null }))} still working={working}>{working ? "" : "–"}</Drawing>;
}

export function Drawing({ size, rings, still, label, working = false, children }: {
  size: number; rings: { signal: Signal; value: number | null }[]; still: boolean; label?: string; working?: boolean; children: ReactNode;
}) {
  return (
    <div className={`rings${rings.length < 3 ? " roomy" : ""}${label ? "" : " empty"}${working ? " working" : ""}`}
         style={{ width: size, height: size, "--size": `${size}px` } as CSSProperties}>
      <svg role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} width={size} height={size} viewBox="0 0 148 148">
        <g transform="rotate(-90 74 74)">
          {rings.map(({ signal, value }, i) => {
            const r = RADII[i];
            const length = 2 * Math.PI * r;
            const offset = length * (1 - (value ?? 0));
            const common = {
              cx: 74, cy: 74, r, fill: "none", strokeWidth: 10, strokeLinecap: "round" as const,
              className: `ring ${signal}`, "data-signal": signal, strokeDasharray: length,
            };
            return (
              <g key={signal}>
                <circle cx={74} cy={74} r={r} fill="none" strokeWidth={10} className="ring-track" />
                {value !== null && (still
                  ? <circle {...common} strokeDashoffset={offset} />
                  : <motion.circle {...common} initial={{ strokeDashoffset: length }} animate={{ strokeDashoffset: offset }}
                                   transition={{ duration: 0.9, delay: 0.15 * i, ease: [0.2, 0.7, 0.2, 1] }} />)}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="rings-score" aria-hidden="true">{children}</div>
    </div>
  );
}
