/** How the engine reads a program, step by step, with its real output for a four-line loop. */
import { AnimatePresence, motion } from "framer-motion";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import facts from "../pages/landing.json";
import { useReducedMotion } from "./motion";
import { Prose } from "./Prose";
import { ScoreRings } from "./ScoreRings";

const { demo } = facts;
const chips = (words: string[]) => <p className="chips">{words.map((w, i) => <code key={i}>{w}</code>)}</p>;

const STEPS: { name: string; says: string; shows: ReactNode }[] = [
  { name: "Code", says: "A program, in C, C++, Java, JavaScript or Python. Its names and layout are about to stop mattering.",
    shows: <pre>{facts.code}</pre> },
  { name: "Tree", says: "It is read into a tree made of the same few parts in every language. Python's for and Java's for-each both become a LOOP that counts.",
    shows: <pre className="tree">{facts.tree.map(([depth, kind, text]) => `${"  ".repeat(depth as number)}${kind}${text ? ` ${text}` : ""}`).join("\n")}</pre> },
  { name: "Tokens", says: `The tree becomes ${facts.tokens.length} plain tokens, without a single name. The longest runs that two programs share are matched.`,
    shows: chips(facts.tokens) },
  { name: "Fingerprints", says: `${facts.pieces} overlapping pieces are turned into numbers, and ${facts.fingerprints.length} are kept. Two programs with the same fingerprints share those pieces, and very large classes are searched by them.`,
    shows: chips(facts.fingerprints) },
  { name: "Score", says: "Structure and token order make the score; shared comments or messages can raise it. Here, a C++ program and its Python translation. A person decides what it means.",
    shows: <ScoreRings score={demo.score} structure={demo.signals.structure} tokens={demo.signals.tokens} behaviour={null} size={190} two /> },
];
const TINTS = ["violet", "blue", "pink", "amber", "green"];
const SHOWN_FOR = 2400; // ms for each step, once

export function Pipeline() {
  const reduced = useReducedMotion();
  const [at, setAt] = useState(reduced ? STEPS.length - 1 : 0);
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);

  useEffect(() => { // plays once, when it comes into view
    if (reduced || typeof IntersectionObserver !== "function") return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      setPlaying(true);
    }, { threshold: 0.6 });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, [reduced]);
  useEffect(() => {
    if (!playing) return;
    if (at === STEPS.length - 1) return setPlaying(false);
    const timer = setTimeout(() => setAt(at + 1), SHOWN_FOR);
    return () => clearTimeout(timer);
  }, [playing, at]);

  const pick = (next: number) => {
    setPlaying(false);
    setAt(next);
  };
  const move = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (at + step + STEPS.length) % STEPS.length;
    pick(next);
    (tabs.current!.children[next] as HTMLElement).focus();
  };
  const step = STEPS[at];
  return (
    <div className="pipeline panel" ref={box}>
      <div className="steps" role="tablist" aria-label="From code to score" ref={tabs} onKeyDown={move}>
        {STEPS.map((s, i) => (
          <button key={s.name} type="button" role="tab" id={`step-${i}`} aria-selected={i === at} aria-controls="step-panel"
                  tabIndex={i === at ? 0 : -1} className={`tint-${TINTS[i]}`} onClick={() => pick(i)}>
            <b aria-hidden="true">{i + 1}</b>{s.name}
          </button>
        ))}
      </div>
      <div id="step-panel" role="tabpanel" aria-labelledby={`step-${at}`} className="step">
        <p><Prose>{step.says}</Prose></p>
        {reduced ? <div className="shows" tabIndex={0} role="group" aria-label={`${step.name}, as the engine sees it`}>{step.shows}</div> : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={at} className="shows" tabIndex={0} role="group" aria-label={`${step.name}, as the engine sees it`}
                        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
              {step.shows}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
      {playing && <button type="button" className="small" onClick={() => setPlaying(false)}>Pause</button>}
    </div>
  );
}
