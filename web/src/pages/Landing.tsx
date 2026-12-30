/** The front page: what CodeDNA does, seen working. Everything it shows of the engine is real. */
import { type FocusEvent, useEffect, useRef, useState } from "react";
import { CROSS } from "../tools/examples";
import { Code, Lock, Pause, Person, Play, Plus, Right } from "../ui/icons";
import { useReducedMotion } from "../ui/motion";
import { Prose } from "../ui/Prose";
import { CountUp, FloatIn, Rise } from "../ui/Rise";
import { StaticCode } from "../ui/StaticCode";
import type { Theme } from "../ui/theme";
import { ClassPicture } from "./landing/art";
import { Cards } from "./landing/Cards";
import { type Asked, Demo } from "./landing/Demo";
import { Hero } from "./landing/Hero";
import { Last } from "./landing/Last";
import { Story } from "./landing/Story";
import { Worlds } from "./landing/Worlds";
import { type Language, TINTS, type You } from "./landing/YourCode";
import facts from "./landing.json";

const NUMBERS = [
  { number: "0.958", what: "Telling copies from honest work",
    when: "AUC on 681 held-out pairs of real contest code. 0.5 is guessing, 1 is perfect." },
  { number: "86%", what: "Translations found, across five languages",
    when: "Of 1,991 programs rewritten in another language, with 1 false flag among 1,991 unrelated pairs." },
  { number: "42% → 9%", what: "Fewer honest pairs listed",
    when: "On held-out tiny assignments, once a pair is judged against its class. The drawback: about half of the copies are then listed." },
];
/** The same measure for the three tools. Its bars start at 0.5, which is guessing. */
const BESIDE = [["CodeDNA", "0.958"], ["JPlag", "0.928"], ["Dolos", "0.908"]];

const QUESTIONS: [string, string][] = [
  ["Is my students' code uploaded?", "No. The engine is downloaded to your browser and runs there. Nothing about your students is sent to our server, with or without an account. One extra can send something: Find on GitHub looks for up to three lines that you choose. It shows them first, every time, and sends nothing until you press its button."],
  ["Does a high score mean that one was taken from the other?", "No. It means they are built alike. Short tasks have few sensible answers, so honest programs can look the same. CodeDNA shows you what matches; you decide what it means."],
  ["Which languages can it read?", "C, C++, C#, Java, JavaScript, TypeScript, Python, Go, PHP and Kotlin, in any combination. TypeScript, Go and Kotlin are new, and their accuracy has not been measured yet. Only Python programs can also be run on your tests, because the sealed part of the browser that runs them is built for Python."],
  ["How is it different from MOSS, JPlag or Dolos?", "Those compare programs within one language. CodeDNA reads ten languages into one neutral form, so it can also set a C++ program beside its Python translation. On tiny tasks every tool is much less certain, including this one."],
  ["Can it say who wrote the code first?", "No. An estimate was built and tested, and it did no better than the submission times. So CodeDNA shows the times and leaves it there."],
  ["Can it help me give marks?", "Yes. Every class has a Marks tab: choose the parts of the mark, let your Python tests fill in theirs, and add comments. It fills in the marks file you downloaded from Moodle or Canvas, or makes a spreadsheet. Similarity never changes a mark."],
  ["Can it check essays too?", "Yes. Text Similarity compares two texts, and Batch Check a whole class of Word, PDF and text files. Both look for the same words, so a text that was written again in other words is not found. Writing Check looks at spelling and grammar, in English."],
  ["What does it cost?", "Nothing. There are no payments."],
  ["Do I need an account?", "No. Every tool works without one. A free account only keeps the starter code you choose, so that you have it on another computer."],
];

/**
 * Whoever goes through the page with the keyboard always sees where they are: in view, and not under the next page of the
 * deck, which may have been lying there for a while.
 */
function keepInSight({ target }: FocusEvent) {
  if (!target.matches(":focus-visible")) return; // a mouse is there already
  target.scrollIntoView?.({ block: "nearest", behavior: "instant" });
  const next = target.closest(".feature")?.nextElementSibling;
  for (let tries = 0; next && tries < 12; tries++) {
    const under = target.getBoundingClientRect().bottom + 24 - next.getBoundingClientRect().top;
    if (under <= 0) return;
    window.scrollBy?.({ top: -under, behavior: "instant" });
  }
}

export function Landing({ theme, onTheme }: { theme: Theme; onTheme(chosen: Theme, from?: Element): void }) {
  const [asked, setAsked] = useState<Asked | null>(null);
  const reduced = useReducedMotion();
  const [still, setStill] = useState(false); // the visitor stopped everything that keeps moving
  const [covered, setCovered] = useState(false); // the names in the picture of two linked programs
  const [you, setYou] = useState<You>({ name: "you", language: "C++", own: false });
  const demo = useRef<HTMLElement>(null);
  const all = useRef<HTMLDivElement>(null);
  useEffect(() => { // what is far below was left out of the first layout: now it gets its own, one part after the other
    const parts = [...all.current!.children].slice(1) as HTMLElement[];
    let timer = window.setTimeout(function next() {
      parts.shift()?.style.setProperty("content-visibility", "visible");
      if (parts.length) timer = window.setTimeout(next, 80);
    }, 500);
    return () => clearTimeout(timer);
  }, []);
  const start = () => {
    setAsked((now) => now ?? "compare");
    demo.current?.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth" });
  };
  const pause = (
    <button type="button" className="pause" aria-label={still ? "Start the movement again" : "Stop the movement"} onClick={() => setStill(!still)}>
      {still ? <Play /> : <Pause />}
    </button>
  );
  const { names, standout } = facts.class.pair;

  return (
    <div className={`landing${still ? " still" : ""}`} ref={all} onFocus={keepInSight}>
      <Hero still={still} pause={pause} you={you} onYou={setYou}>
        <div>
          <p className="sub">CodeDNA is a free code similarity checker. It compares how programs are built, even when the names, the layout and the language are different.</p>
          <p className="big-buttons">
            <button type="button" className="main beam" onClick={start}>Compare two programs</button>
            <a className="button" href="#/tools/batch">Check a class</a>
          </p>
        </div>
      </Hero>

      <section className="try" aria-labelledby="try" ref={demo}>
        <div className="wide-row">
          <FloatIn id="try" sub="The engine runs in this page. Change either program and compare them again.">A C++ program and its Python translation</FloatIn>
          <Demo asked={asked} onAsk={setAsked} />
          <ul className="promises">
            <li className="tint-green"><Lock />Your code stays in your browser</li>
            <li className="tint-violet"><Person />Works without an account</li>
            <li className="tint-pink"><Code />Five languages</li>
          </ul>
        </div>
      </section>

      <section className="ideas" aria-labelledby="ideas">
        <FloatIn id="ideas" sub="Every version in a row has the same structure, so CodeDNA reads it as the same code.">One idea, many languages</FloatIn>
        {facts.ideas.map((row, i) => (
          <div key={i} className="sliding">
            {/* The row is there four times, so that it can slide without an end. It is read out once. */}
            {[0, 1, 2, 3].map((copy) => (
              <ul key={copy} aria-hidden={copy > 0}>
                {row.map(([language, code]) => <li key={language} className={`tint-${TINTS[language as Language]}`}><b>{language}</b> <code>{code}</code></li>)}
              </ul>
            ))}
          </div>
        ))}
        {pause}
      </section>

      <Story you={you} still={still} end={<p><a className="button main" href="#/docs">See how it works</a></p>} />

      <Cards />

      {/* On a large screen each of these slides over the one before it */}
      <div className="deck">
        <section className="feature flooded tint-pink" aria-labelledby="names">
          <div>
            <FloatIn id="names" sub="Names, layout and even the language can change while the structure stays close. Matching blocks are linked across both files.">New names. <br />Same structure.</FloatIn>
            <p><label className="check"><input type="checkbox" checked={covered} onChange={(e) => setCovered(e.target.checked)} /> Cover the names</label></p>
            <p><a className="button main" href="#/tools/cross-language">Try Cross-Language Check</a></p>
          </div>
          <Rise className="stage linked-code" as="div" aria-hidden="true">
            <div className="sheet-of"><b>C++, lines 11–15</b><StaticCode text={CROSS[0].text} only={[11, 15]} covered={covered} /></div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path className="across" d="M0 30C55 30 45 8 100 8V92C45 92 55 78 0 78Z" /><path className="down" d="M26 0C26 55 8 45 8 100H92C92 45 74 55 74 0Z" /></svg>
            <div className="sheet-of"><b>Python, lines 4–10</b><StaticCode text={CROSS[1].text} only={[4, 10]} covered={covered} /></div>
          </Rise>
        </section>

        <section className="feature flooded tint-teal" aria-labelledby="class">
          <div>
            <FloatIn id="class" sub="Drop in a folder. The pairs that stand out from the class come first, because short tasks make honest answers look alike.">Your whole class, in one picture</FloatIn>
            <p><a className="button main" href="#/class/sample">Try a sample class</a></p>
          </div>
          <Rise className="stage" as="div">
            <div className="sheet-of map"><ClassPicture /></div>
            <div className="sheet-of about moves"><b>{names.join(" and ")}</b> <span>Stands out from the class by {standout.toFixed(2)}</span></div>
          </Rise>
        </section>

        <section className="feature flooded tint-green" aria-labelledby="private">
          <div>
            <FloatIn id="private" sub="The engine is downloaded to your browser and works there, so comparing sends nothing anywhere. Only you can send something: a few lines you choose, if you look for them on GitHub.">Private by design</FloatIn>
            <p><a className="button main" href="#/privacy">How it stays private</a></p>
          </div>
          <Rise className="stage guarded" as="div" aria-hidden="true">
            <i className="orbit small" /><i className="orbit" /><span className="lock"><Lock size={76} /></span>
            <b className="moves">No upload</b><b className="moves">No tracking</b>
            <b className="moves">Sealed sandbox</b><b className="moves">Runs in your browser</b>
          </Rise>
        </section>
      </div>

      <div data-claims>
        <section className="numbers-section flooded tint-amber" aria-labelledby="numbers">
          <div className="wide-row">
            <FloatIn id="numbers" sub="Every number comes with how it was measured.">Measured, with the conditions</FloatIn>
            <ul className="numbers">
              {NUMBERS.map((n, i) => (
                <li key={n.number}>
                  <b className="big"><CountUp>{n.number}</CountUp></b><strong>{n.what}</strong><span>{n.when}</span>
                  {i === 0 && (
                    <dl>{BESIDE.map(([who, auc]) => <div key={who}><dt>{who}</dt><dd><i style={{ width: `${(Number(auc) - 0.5) * 200}%` }} />{auc}</dd></div>)}</dl>
                  )}
                </li>
              ))}
            </ul>
            <p><a href="#/benchmarks">More results, and where it does badly<Right size={16} /></a></p>
          </div>
        </section>

        <Worlds theme={theme} onTheme={onTheme} />

        <section className="questions wide-row" aria-labelledby="questions">
          <div>
            <FloatIn id="questions" sub="Short answers, including what CodeDNA can't do.">Questions</FloatIn>
          </div>
          <div>
            {QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}<Plus /></summary><p><Prose>{a}</Prose></p></details>)}
          </div>
        </section>
      </div>

      <Last still={still} />
    </div>
  );
}
