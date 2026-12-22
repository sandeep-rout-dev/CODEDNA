/** The first page: what CodeDNA does, seen working. Everything it shows of the engine is real. */
import { lazy, Suspense, useRef, useState } from "react";
import { CROSS } from "../tools/examples";
import { Parts } from "../ui/Legend";
import { Pipeline } from "../ui/Pipeline";
import { ScoreRings } from "../ui/ScoreRings";
import { Strand } from "../ui/Strand";
import { State } from "../ui/ToolPage";
import { TOOLS } from "../ui/tools";
import facts from "./landing.json";

const LiveDemo = lazy(() => import("../tools/LiveDemo").then((m) => ({ default: m.LiveDemo })));
const { demo } = facts;

const NUMBERS = [
  { number: "0.958", what: "Telling copies from honest work",
    when: "AUC on 681 held-out pairs of real contest code, against JPlag's 0.928 and Dolos's 0.908. 0.5 is guessing, 1 is perfect." },
  { number: "86%", what: "Translations found, across five languages",
    when: "Of 1,991 programs rewritten in another language, with 1 false flag among 1,991 unrelated pairs." },
  { number: "42% → 9%", what: "Fewer honest pairs listed",
    when: "On held-out tiny assignments, once a pair is judged against its class. The price: about half of the copies are then listed." },
];

const QUESTIONS: [string, string][] = [
  ["Is my students' code uploaded?", "No. The engine is downloaded to your browser and runs there. There is no server that could receive code, and the site's own security policy blocks every other address."],
  ["Does a high score mean that one was taken from the other?", "No. It means they are built alike. Short tasks have few sensible answers, so honest programs can look the same. CodeDNA shows you what matches; you decide what it means."],
  ["Which languages can it read?", "C, C++, Java, JavaScript and Python, in any combination. Only Python programs can also be run on your tests, because only Python runs safely inside a browser."],
  ["How is it different from MOSS, JPlag or Dolos?", "Those compare programs within one language. CodeDNA reads all five into one neutral form, so it can also set a C++ program beside its Python translation. On tiny tasks every tool is much less certain, including this one."],
  ["Can it say who wrote the code first?", "No. An estimate was built and tested, and it did no better than the submission times. So CodeDNA shows the times and leaves it there."],
  ["What does it cost?", "Nothing. There are no accounts and no payments."],
];

export function Landing() {
  const [live, setLive] = useState(false);
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const start = () => {
    setLive(true); // the button that was pressed may be gone, so the focus goes to the demo
    title.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView?.({ block: "start" });
  };
  return (
    <div className="landing">
      <section className="hero2">
        <Strand />
        <div className="hero-words">
          <h1>Code compared by its DNA, even across languages</h1>
          <p className="lead">CodeDNA finds programs that are built alike, whatever their names, layout or language. It shows you what matches. You decide what it means.</p>
          <p className="actions">
            <button type="button" className="main" onClick={start}>Try the live demo</button>
            <a className="button" href="#/tools/batch">Check a class</a>
          </p>
          <p className="quiet"><b>Your students' code never leaves this computer.</b> Nothing is uploaded, and there is no account.</p>
        </div>
        <div className="hero-result panel">
          <p className="quiet">C++ against its Python translation</p>
          <div className="score-row">
            <ScoreRings score={demo.score} structure={demo.signals.structure} tokens={demo.signals.tokens} behaviour={null} size={176} />
          </div>
          <Parts signals={demo.signals} />
        </div>
      </section>

      <section aria-labelledby="demo" ref={section} className="demo">
        <h2 id="demo" ref={title} tabIndex={-1}>See it work</h2>
        {live ? (
          <Suspense fallback={<State kind="loading">Opening the demo…</State>}><LiveDemo /></Suspense>
        ) : (
          <div className="panel">
            <div className="pair-editors">
              {CROSS.map((side, i) => (
                <div key={i}>
                  <p className="side-head"><b>{["C++", "Python"][i]}</b></p>
                  <pre className="sample" tabIndex={0} aria-label={["The C++ program", "The Python program"][i]}>{side.text}</pre>
                </div>
              ))}
            </div>
            <p className="actions">
              <span className="quiet grow">Two programs, one idea. Change either one and compare them yourself.</span>
              <button type="button" onClick={start}>Change and run it</button>
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="how">
        <h2 id="how">From code to DNA</h2>
        <Pipeline />
      </section>

      <section aria-labelledby="tools">
        <h2 id="tools">Seven tools, one engine</h2>
        <ul className="tool-cards">
          {TOOLS.map((t) => (
            <li key={t.id}><a href={`#${t.path}`} className="card"><span className="icon">{t.icon}</span><b>{t.label}</b><span>{t.blurb}</span></a></li>
          ))}
        </ul>
      </section>

      <div data-claims>
        <section aria-labelledby="numbers">
          <h2 id="numbers">Measured, with the conditions</h2>
          <ul className="numbers">
            {NUMBERS.map((n) => <li key={n.number} className="panel"><b className="big">{n.number}</b><strong>{n.what}</strong><span>{n.when}</span></li>)}
          </ul>
          <p><a href="#/benchmarks">All results, and where it does badly</a></p>
        </section>

        <section aria-labelledby="questions">
          <h2 id="questions">Questions</h2>
          <div className="faq">
            {QUESTIONS.map(([q, a]) => <details key={q} className="card"><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>
      </div>
    </div>
  );
}
