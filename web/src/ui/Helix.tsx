/** The DNA picture: decoration only. It turns once when it comes into view, and then rests. */
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

const [WIDTH, MIDDLE, HEIGHT, RUNGS] = [640, 150, 92, 27];
const COLOURS = ["violet", "teal", "amber", "pink", "green", "blue"];
const y = (x: number, turned: number) => MIDDLE + HEIGHT * Math.sin((x / WIDTH) * Math.PI * 3.2 + turned);
const strand = (turned: number) =>
  Array.from({ length: WIDTH / 8 + 1 }, (_, i) => `${i ? "L" : "M"}${i * 8} ${y(i * 8, turned).toFixed(1)}`).join("");

export function Helix() {
  const reduced = useReducedMotion();
  const [turned, setTurned] = useState(0);
  const box = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (reduced || typeof IntersectionObserver !== "function") return;
    let frame = 0;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      const started = performance.now();
      const turn = (now: number) => {
        const t = Math.min(1, Math.max(0, now - started) / 4500);
        setTurned((t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) * Math.PI * 2);
        if (t < 1) frame = requestAnimationFrame(turn);
      };
      frame = requestAnimationFrame(turn);
    }, { threshold: 0.4 });
    seen.observe(box.current!);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [reduced]);

  return (
    <svg className="helix" ref={box} viewBox={`-8 40 ${WIDTH + 16} 220`} aria-hidden="true">
      <defs>
        <linearGradient id="helix-front"><stop stopColor="#5b47d6" /><stop offset="0.5" stopColor="#0a7a96" /><stop offset="1" stopColor="#c2307a" /></linearGradient>
        <linearGradient id="helix-back"><stop stopColor="#a9dbe8" /><stop offset="0.5" stopColor="#c9bffb" /><stop offset="1" stopColor="#ffd3a3" /></linearGradient>
      </defs>
      <path d={strand(turned + Math.PI)} stroke="url(#helix-back)" className="strand" />
      {Array.from({ length: RUNGS }, (_, i) => {
        const x = 12 + (i * (WIDTH - 24)) / (RUNGS - 1);
        const [front, back] = [y(x, turned), y(x, turned + Math.PI)];
        if (Math.abs(front - back) < 26) return null; // where the strands cross
        return (
          <g key={i}>
            <path d={`M${x} ${front}V${MIDDLE}`} className={`rung ${COLOURS[i % 6]}`} />
            <path d={`M${x} ${MIDDLE}V${back}`} className={`rung far ${COLOURS[(i + 3) % 6]}`} />
          </g>
        );
      })}
      <path d={strand(turned)} stroke="url(#helix-front)" className="strand" />
    </svg>
  );
}
