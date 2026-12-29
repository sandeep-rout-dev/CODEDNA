/** The nine tools as a row of cards that slides, by finger, by keyboard or with its two buttons. */
import { useEffect, useRef, useState } from "react";
import { Left, Right } from "../../ui/icons";
import { useReducedMotion } from "../../ui/motion";
import { FloatIn } from "../../ui/Rise";
import { TOOLS } from "../../ui/tools";
import { ART } from "./art";

// At its end a button is aria-disabled, not disabled: whoever is pressing it keeps the focus.
export function Cards() {
  const list = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  const [at, setAt] = useState<"start" | "middle" | "end">("start");
  const look = () => {
    const { scrollLeft, scrollWidth, clientWidth } = list.current!;
    setAt(scrollLeft < 8 ? "start" : scrollLeft > scrollWidth - clientWidth - 8 ? "end" : "middle");
  };
  useEffect(() => {
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }, []);
  const move = (by: number) => {
    const [first, second] = [...list.current!.children] as HTMLElement[];
    list.current!.scrollBy({ left: by * (second.offsetLeft - first.offsetLeft), behavior: reduced ? "auto" : "smooth" });
  };
  return (
    <section className="cards-section" aria-labelledby="tools">
      <div className="wide-row">
        <div>
          <FloatIn id="tools" sub="Start with two programs, two essays, or a whole class.">Nine tools, all private</FloatIn>
        </div>
        <div className="arrows">
          <button type="button" aria-label="Previous tools" aria-disabled={at === "start"} onClick={() => at !== "start" && move(-1)}><Left size={20} /></button>
          <button type="button" aria-label="More tools" aria-disabled={at === "end"} onClick={() => at !== "end" && move(1)}><Right size={20} /></button>
        </div>
      </div>
      <ul className="cards" ref={list} onScroll={look}>
        {TOOLS.map((t) => (
          <li key={t.id}>
            <a href={`#${t.path}`} className={`tool-card tint-${t.tint}`}>
              <span className="art" aria-hidden="true"><span className="win">{ART[t.id]}</span></span>
              <b>{t.label}</b> <span className="blurb">{t.blurb}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
