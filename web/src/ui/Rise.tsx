/** What happens when something first comes into view: a part that rises a little, a heading whose words float in, numbers that run up.
    Where that can't be done, they are simply there. */
import { Children, type HTMLAttributes, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

/** Calls `below` if the box is still further down when the page opens, and then `come` once, when it comes into view. */
function watch(box: Element, below: () => void, come: () => void) {
  let first = true;
  const seen = new IntersectionObserver(([entry]) => {
    if (first && !entry.isIntersecting && entry.boundingClientRect.bottom >= 0) below();
    else if (first || entry.isIntersecting) seen.disconnect(); // it was there from the start, or it is there now
    if (!first && entry.isIntersecting) come();
    first = false;
  }, { rootMargin: "0px 0px -10% 0px" });
  seen.observe(box);
  return seen;
}

function useWaiting(box: RefObject<HTMLElement | null>) {
  const reduced = useReducedMotion();
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (reduced || typeof IntersectionObserver !== "function") return;
    const seen = watch(box.current!, () => setWaiting(true), () => setWaiting(false));
    return () => {
      seen.disconnect();
      setWaiting(false);
    };
  }, [reduced, box]);
  return waiting ? " waiting" : "";
}

export function Rise({ className = "", as: Box = "section", ...rest }: HTMLAttributes<HTMLElement> & { as?: "section" | "div" }) {
  const box = useRef<HTMLElement & HTMLDivElement>(null);
  return <Box ref={box} className={`rise${useWaiting(box)} ${className}`} {...rest} />;
}

/** A heading whose words float in one after the other, and the line under it, which follows them. */
export function FloatIn({ id, sub, children }: { id: string; sub?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  let turn = 0;
  const words = Children.map(children, (child) => typeof child !== "string" ? child
    : child.split(/(\s+)/).map((word, i) => word.trim() ? <span key={i} style={{ "--turn": turn++ } as object}>{word}</span> : word));
  return (
    <div ref={box} className={`float-in${useWaiting(box)}`}>
      <h2 id={id}>{words}</h2>
      {sub && <p className="sub" style={{ "--turn": turn } as object}>{sub}</p>}
    </div>
  );
}

/** Text with numbers in it, which run up from nothing when it comes into view. */
export function CountUp({ children: text }: { children: string }) {
  const reduced = useReducedMotion();
  const box = useRef<HTMLSpanElement>(null);
  const [part, setPart] = useState(1);
  useEffect(() => {
    if (reduced || typeof IntersectionObserver !== "function") return;
    let frame = 0;
    const seen = watch(box.current!, () => {}, () => {
      const started = performance.now();
      const run = (now: number) => {
        const done = Math.min(1, Math.max(0, now - started) / 1300);
        setPart(1 - (1 - done) ** 4);
        if (done < 1) frame = requestAnimationFrame(run);
      };
      frame = requestAnimationFrame(run);
    });
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      setPart(1);
    };
  }, [reduced]);
  return <span ref={box}>{part === 1 ? text : text.replace(/\d+(\.\d+)?/g, (n, after: string | undefined) => (Number(n) * part).toFixed(after ? after.length - 1 : 0))}</span>;
}
