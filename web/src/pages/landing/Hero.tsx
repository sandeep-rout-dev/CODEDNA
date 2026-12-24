/**
 * The first screen. The same small program is written again in another language, with another name in it, and the
 * colour of the page changes with it. The DNA that winds through the headline is the program's own: it never changes.
 */
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { stepsOf } from "../../ui/kinds";
import { useReducedMotion } from "../../ui/motion";
import { type Plan, useStrand } from "../../ui/useStrand";
import { enter, type Tint } from "../../ui/world";
import { asName, type Language, tiny, TINTS, type You, YourCode } from "./YourCode";

const STEPS = stepsOf(tiny.tokens);
/** What it shows by itself, until someone takes over. */
const SHOWN: [Language, string][] = [["C++", "you"], ["Python", "score"], ["JavaScript", "stars"], ["Java", "lives"], ["C", "points"]];
const EVERY = 4200; // ms

/** Along the page behind two long lines of words; down the page on a phone, where the words stand in four short ones. */
function plan(width: number, height: number): Plan {
  if (width < height * 1.05) {
    const radius = Math.min(width * 0.49, 280);
    return { from: [width / 2, -60], to: [width / 2, height + 60], radius, turns: (height + 120) / (radius * 4.3), thick: radius * 0.08, gap: radius * 0.24 };
  }
  const radius = height * 0.365;
  const over = width * 0.05;
  return { from: [-over, height * 0.505], to: [width + over, height * 0.505], radius, turns: (width + over * 2) / (radius * 4.4), thick: radius * 0.074, gap: radius * 0.215 };
}

export function Hero({ still, pause, children, you, onYou }: {
  still: boolean; pause: ReactNode; children: ReactNode;
  /** The story further down goes on with it. */
  you: You; onYou(next: You): void;
}) {
  const reduced = useReducedMotion();
  const { name, language, own } = you;
  const tint = TINTS[language];
  const [typed, setTyped] = useState("");
  const [taken, setTaken] = useState(false); // someone uses it: it no longer goes on by itself
  const [settled, setSettled] = useState<Tint>(tint); // the colour that fills the screen; the next one spreads over it
  const [box, headline, back, front, flood] = [useRef<HTMLElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null)];
  const spreading = useRef<Animation | null>(null);
  const strand = useStrand({ box: headline, back, front, plan, tint, steps: STEPS, still, shadow: 20, moat: 5 });

  useLayoutEffect(() => enter(tint), [tint]);
  useLayoutEffect(() => { // the flood stays until the screen under it has its colour: without it the old one would flash
    if (spreading.current?.playState !== "finished") return;
    spreading.current.cancel();
    spreading.current = null;
  }, [settled]);

  const go = useCallback((next: Language, called: string, key?: HTMLElement | null) => {
    const to = TINTS[next];
    onYou({ name: called, language: next, own });
    if (next === language) return;
    strand.kick(2.4);
    strand.wave();
    if (spreading.current) { // pressed again meanwhile: the last colour is there at once
      spreading.current.onfinish = null;
      spreading.current.cancel();
      spreading.current = null;
      setSettled(TINTS[language]);
    }
    const layer = flood.current;
    if (reduced || !layer?.animate) return setSettled(to);
    const area = box.current!.getBoundingClientRect();
    const start = (key ?? box.current!.querySelector(`.keys .tint-${to}`))!.getBoundingClientRect();
    const [x, y] = [start.left + start.width / 2 - area.left, start.top + start.height / 2 - area.top];
    const far = Math.hypot(Math.max(x, area.width - x), Math.max(y, area.height - y));
    layer.className = `flood tint-${to}`;
    const animation = layer.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far}px at ${x}px ${y}px)` }], { duration: 1150, easing: "cubic-bezier(0.55, 0, 0.35, 1)", fill: "forwards" });
    spreading.current = animation;
    animation.onfinish = () => setSettled(to);
  }, [language, own, onYou, reduced, strand]);

  // It goes through the languages by itself until someone uses it, stops it, or scrolls on.
  useEffect(() => {
    if (taken || still || reduced || typeof IntersectionObserver !== "function") return;
    let timer = 0;
    const seen = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (!entry.isIntersecting) return;
      timer = window.setTimeout(() => {
        const at = SHOWN.findIndex(([l]) => l === language);
        go(...SHOWN[(at + 1) % SHOWN.length]);
      }, EVERY);
    }, { threshold: 0.3 });
    seen.observe(headline.current!);
    return () => {
      clearTimeout(timer);
      seen.disconnect();
    };
  }, [taken, still, reduced, language, go]);

  const type = (text: string) => {
    setTaken(true);
    setTyped(text);
    const own = asName(text);
    onYou({ name: own || "you", language, own: !!own });
    strand.kick(1.1);
    strand.wave();
  };

  return (
    <section className={`hero flooded tint-${settled}`} ref={box}>
      <div className="flood" ref={flood} aria-hidden="true" />
      <div className="headline" ref={headline}>
        <canvas className="strand" ref={back} aria-hidden="true" />
        <h1><span><i>Names</i> <i>change.</i></span> <span><i>DNA</i> <i>doesn't.</i></span></h1>
        <canvas className="strand before" ref={front} aria-hidden="true" />
        {pause}
      </div>
      <div className="wide-row beginning">
        {children}
        <YourCode name={name} typed={typed} language={language} onType={type} onUse={() => setTaken(true)}
                  onLanguage={(next, key) => { setTaken(true); go(next, name, key); }} />
      </div>
    </section>
  );
}
