/** The DNA strand behind the title: decoration only. It turns once and then rests. */
import { motion } from "framer-motion";
import { useReducedMotion } from "./motion";

const RUNGS = 34;
const COLOURS = ["structure", "tokens", "behaviour"];

export function Strand() {
  const reduced = useReducedMotion();
  return (
    <svg className="strand" viewBox="0 0 1120 160" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: RUNGS }, (_, i) => {
        const x = 20 + i * 33;
        const turn = Math.sin((i / RUNGS) * Math.PI * 5);
        const rung = (
          <>
            <line x1={x} x2={x} y1={80 - 60} y2={80 + 60} className={`strand-line ${COLOURS[i % 3]}`} />
            <circle cx={x} cy={20} r={3.5} className={`strand-dot ${COLOURS[i % 3]}`} />
            <circle cx={x} cy={140} r={3.5} className={`strand-dot ${COLOURS[(i + 1) % 3]}`} />
          </>
        );
        const style = { transformOrigin: `${x}px 80px` };
        return reduced ? <g key={i} style={{ ...style, transform: `scaleY(${turn})` }}>{rung}</g> : (
          <motion.g key={i} style={style} initial={{ scaleY: turn }}
                    animate={{ scaleY: Array.from({ length: 13 }, (_, k) => Math.sin((i / RUNGS) * Math.PI * 5 + (k / 12) * Math.PI * 2)) }}
                    transition={{ duration: 4.5, ease: "easeInOut" }}>{rung}</motion.g>
        );
      })}
    </svg>
  );
}
