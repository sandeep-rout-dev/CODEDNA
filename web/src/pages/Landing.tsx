/** The front page: what CodeDNA does, seen working. Everything it shows of the engine is real. */
import { useRef, useState } from "react";
import { CROSS } from "../tools/examples";
import { Helix } from "../ui/Helix";
import { Code, Lock, Pause, Person, Play, Plus, Right } from "../ui/icons";
import { useReducedMotion } from "../ui/motion";
import { Pipeline } from "../ui/Pipeline";
import { Prose } from "../ui/Prose";
import { Rise } from "../ui/Rise";
import { StaticCode } from "../ui/StaticCode";
import { ClassPicture } from "./landing/art";
import { Cards } from "./landing/Cards";
import { type Asked, Demo, DEMO } from "./landing/Demo";
import facts from "./landing.json";

/** Bits of code that float beside the headline, each in one of the tools' colours. */
const FLOATING = [
  ["for m in marks:", "violet"], ["=>", "blue"], ["def", "green"], ["while (i < n)", "teal"],
  ["if (m > best)", "pink"], ["cout <<", "coral"], ["{ }", "amber"], ["#include", "blue"],
];
const TINTS: Record<string, string> = { C: "blue", "C++": "violet", Java: "coral", JavaScript: "amber", Python: "green" };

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
  ["Is my students' code uploaded?", "No. The engine is downloaded to your browser and runs there. Nothing about your students is sent to our server, with or without an account, and the site's own security policy blocks every other address."],
  ["Does a high score mean that one was taken from the other?", "No. It means they are built alike. Short tasks have few sensible answers, so honest programs can look the same. CodeDNA shows you what matches; you decide what it means."],
  ["Which languages can it read?", "C, C++, Java, JavaScript and Python, in any combination. Only Python programs can also be run on your tests, because the sealed part of the browser that runs them is built for Python."],
  ["How is it different from MOSS, JPlag or Dolos?", "Those compare programs within one language. CodeDNA reads all five into one neutral form, so it can also set a C++ program beside its Python translation. On tiny tasks every tool is much less certain, including this one."],
  ["Can it say who wrote the code first?", "No. An estimate was built and tested, and it did no better than the submission times. So CodeDNA shows the times and leaves it there."],
  ["What does it cost?", "Nothing. There are no payments."],
  ["Do I need an account?", "No. Every tool works without one. A free account only keeps the starter code you choose, so that you have it on another computer."],
];

export function Landing() {
  const [asked, setAsked] = useState<Asked | null>(null);
  const reduced = useReducedMotion();
  const [still, setStill] = useState(false); // the visitor stopped everything that keeps moving
  const demo = useRef<HTMLDivElement>(null);
  const start = () => {
    setAsked((now) => now ?? "compare");
    demo.current?.scrollIntoView?.({ behavior: reduced ? "auto" : "smooth" });
  };
  const pause = (
    <button type="button" className="pause" aria-label={still ? "Start the movement again" : "Stop the movement"} onClick={() => setStill(!still)}>
      {still ? <Play /> : <Pause />}
    </button>
  );
  const region = DEMO.detail!.regions[0];
  const { names, standout } = facts.class.pair;

  return (
    <div className={`landing${still ? " still" : ""}`}>
      <section className="hero">
        <div className="floating" aria-hidden="true">
          {FLOATING.map(([text, tint]) => <span key={text} className={`tint-${tint}`}>{text}</span>)}
        </div>
        <h1>Code compared by its <span className="dna">DNA</span>, <br className="on-wide" />even across languages</h1>
        <p className="sub">New names, new layout, even a new language. CodeDNA compares how programs are built, and shows you what matches.</p>
        <p className="big-buttons">
          <button type="button" className="main" onClick={start}>Compare two programs</button>
          <a className="button" href="#/tools/batch">Check a class</a>
        </p>
        <div className="wide-row" ref={demo}><Demo asked={asked} onAsk={setAsked} /></div>
        <ul className="promises">
          <li className="tint-green"><Lock />Your code stays in your browser</li>
          <li className="tint-violet"><Person />Works without an account</li>
          <li className="tint-pink"><Code />Five languages</li>
        </ul>
        {pause}
      </section>

      <section className="ideas" aria-labelledby="ideas">
        <h2 id="ideas">One idea, many languages</h2>
        <p className="sub">Every version in a row has the same structure, so CodeDNA reads it as the same code.</p>
        {facts.ideas.map((row, i) => (
          <div key={i} className="sliding">
            {/* The row is there four times, so that it can slide without an end. It is read out once. */}
            {[0, 1, 2, 3].map((copy) => (
              <ul key={copy} aria-hidden={copy > 0}>
                {row.map(([language, code]) => <li key={language} className={`tint-${TINTS[language]}`}><b>{language}</b> <code>{code}</code></li>)}
              </ul>
            ))}
          </div>
        ))}
        {pause}
      </section>

      <Cards />

      <Rise className="feature" aria-labelledby="names">
        <div className="words">
          <h2 id="names">New names. <br />Same structure.</h2>
          <p className="sub">Names, layout and even the language can change while the structure stays close. Matching blocks are linked across both files.</p>
          <p><a className="button main" href="#/tools/cross-language">Try Cross-Language Check</a></p>
        </div>
        <div className="stage violet" aria-hidden="true">
          <div className="sheet-of back"><b>C++</b><StaticCode text={CROSS[0].text} marks={region.a} only={[11, 15]} /></div>
          <div className="sheet-of front moves"><b>Python, linked to lines 11–15</b><StaticCode text={CROSS[1].text} marks={region.b} only={[4, 10]} /></div>
        </div>
      </Rise>

      <Rise className="feature turned" aria-labelledby="class">
        <div className="words">
          <h2 id="class">Your whole class, in one picture</h2>
          <p className="sub">Drop in a folder. The pairs that stand out from the class come first, because short tasks make honest answers look alike.</p>
          <p><a className="button main" href="#/class/sample">Try a sample class</a></p>
        </div>
        <div className="stage teal">
          <div className="sheet-of map"><ClassPicture /></div>
          <div className="sheet-of about moves"><b>{names.join(" and ")}</b> <span>Stands out from the class by {standout.toFixed(2)}</span></div>
        </div>
      </Rise>

      <Rise className="feature" aria-labelledby="private">
        <div className="words">
          <h2 id="private">Private by design</h2>
          <p className="sub">Your students' code never leaves this computer. The engine is downloaded to your browser and works there, so comparing sends nothing anywhere.</p>
          <p><a className="button" href="#/privacy">How it stays private</a></p>
        </div>
        <div className="stage green" aria-hidden="true">
          <i className="orbit small" /><i className="orbit" /><span className="lock"><Lock size={58} /></span>
          <b className="moves tint-violet">No upload</b><b className="moves tint-pink">No tracking</b>
          <b className="moves tint-teal">Sealed sandbox</b><b className="moves tint-amber">Runs in your browser</b>
        </div>
      </Rise>

      <Rise className="how-section" aria-labelledby="how">
        <div className="words">
          <h2 id="how">From code to DNA</h2>
          <p className="sub">Names, layout and language are stripped away. What stays is how the program is built.</p>
        </div>
        <Helix />
        <Pipeline />
      </Rise>

      <div data-claims>
        <section className="numbers-section" aria-labelledby="numbers">
          <div className="wide-row">
            <h2 id="numbers">Measured, with the conditions</h2>
            <p className="sub">Every number comes with how it was measured.</p>
            <ul className="numbers">
              {NUMBERS.map((n, i) => (
                <li key={n.number}>
                  <b className="big">{n.number}</b><strong>{n.what}</strong><span>{n.when}</span>
                  {i === 0 && (
                    <dl>{BESIDE.map(([who, auc]) => <div key={who}><dt>{who}</dt><dd><i style={{ width: `${(Number(auc) - 0.5) * 200}%` }} />{auc}</dd></div>)}</dl>
                  )}
                </li>
              ))}
            </ul>
            <p><a href="#/benchmarks">More results, and where it does badly<Right size={16} /></a></p>
          </div>
        </section>

        <section className="questions wide-row" aria-labelledby="questions">
          <div>
            <h2 id="questions">Questions</h2>
            <p className="sub">Short answers, including what CodeDNA can't do.</p>
          </div>
          <div>
            {QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}<Plus /></summary><p><Prose>{a}</Prose></p></details>)}
          </div>
        </section>
      </div>

      <section className="last" aria-labelledby="last">
        <h2 id="last">Two programs. A few seconds. <br className="on-wide" />See what they share.</h2>
        <p className="big-buttons"><a className="button main" href="#/tools/similarity">Compare your own programs</a></p>
      </section>
    </div>
  );
}
