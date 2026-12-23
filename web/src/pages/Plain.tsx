/** Docs, About and Privacy. */
import type { ReactNode } from "react";
import { SOURCE } from "../components/Footer";
import { Check, Lock, Right } from "../ui/icons";
import { ToolHead } from "../ui/ToolPage";
import { type ToolId, TOOLS } from "../ui/tools";
import { OnThisPage, place } from "./OnThisPage";
import { Apart, Kept, Laptop, Linked, OneForm, OneMeaning, SameShape, Sealed, SharedRun, StandsOut, Unwatched } from "./pictures";

const HOW: Record<ToolId, string> = {
  similarity: "Paste or upload two programs. The outer ring is structure: how much of both syntax trees is the same, wherever it stands. The middle ring is token order: the longest runs both share, and how many fingerprints they have in common. For Python, both can also be run on the same inputs, which fills the inner ring.",
  "cross-language": "The same comparison for two different languages. Matching blocks are numbered, and choosing one marks it in both programs.",
  batch: "Add a zip or a folder with one folder or file per student. Pairs are ranked by how far they rise above what those two usually score in the class, so a task where everyone writes the same thing doesn't flood the list. The heatmap shows every pair at once, and marks those that were not compared in full.",
  graph: "Submissions that score at least the slider's value are linked, and chains of links make groups. If you added submission times, arrows show which one came in earlier. They don't show who wrote the code.",
  tester: "Write inputs and, if you like, the expected answers. Every student's Python program runs on them in a sealed part of the browser. A rare wrong answer shared by two students is pointed out, because one misunderstanding can cause it too.",
  explain: "Each reason comes from something the engine measured, and points to the lines where it can. Your marks and notes are kept beside it, and a report can be printed with either name hidden.",
  templates: "Code you gave everyone is left out before anything is compared. Large pieces are found even where students renamed things or translated them. Save it here once and Batch Check offers it.",
};

const METHODS: { title: string; picture: ReactNode; says: string }[] = [
  { title: "One neutral form", picture: <OneForm />,
    says: "Each program is parsed, then rewritten as a tree made of the same few parts for all five languages. Names, layout and literal values are dropped. Loops of every kind become one kind of loop, and code that has no effect is taken out." },
  { title: "Comments and messages", picture: <Apart />,
    says: "Comments and printed messages are compared apart from the code. Sharing them can raise a score, by up to about 0.3 when the code itself has little in common. It never lowers a score, and the page says how much was added." },
  { title: "Structure: subtree hashing", picture: <SameShape />,
    says: "Every subtree gets a number worked out from its shape. Equal numbers mean equal shapes, so a function that moved to another place still matches." },
  { title: "Token order: tiling and fingerprints", picture: <SharedRun />,
    says: "Greedy String Tiling finds the longest runs of tokens that both programs share, without counting any token twice. Winnowing keeps a small sample of overlapping pieces as fingerprints, so a class of more than about 316 can be searched without comparing every pair in full." },
  { title: "Groups: union-find", picture: <Linked />,
    says: "Links above the chosen score are joined into groups in almost constant time each, which is why the slider answers at once." },
];
const SECTIONS = [
  { title: "The tools", within: TOOLS.map((t) => t.label) }, { title: "The methods", within: METHODS.map((m) => m.title) },
  { title: "Its limits" },
];

export function Docs() {
  return (
    <>
      <ToolHead title="How it works" subtitle="What each tool does, and the methods behind the score." />
      <div className="docs">
        <OnThisPage sections={SECTIONS} />
        <div>
          <h2 {...place("The tools")}>The tools</h2>
          <ul className="tool-rows">
            {TOOLS.map((t) => (
              <li key={t.id} className={`tint-${t.tint}`}>
                <span className="tool-icon">{t.icon}</span>
                <div><h3 {...place(t.label)}><a href={`#${t.path}`}>{t.label}<Right size={17} /></a></h3><p>{HOW[t.id]}</p></div>
              </li>
            ))}
          </ul>

          <h2 {...place("The methods")}>The methods</h2>
          <ul className="methods">
            {METHODS.map(({ title, picture, says }) => <li key={title}>{picture}<div><h3 {...place(title)}>{title}</h3><p>{says}</p></div></li>)}
          </ul>

          <section className="candid">
            <h2 {...place("Its limits")}>Its limits</h2>
            <ul>
              <li><b>It can miss a match,</b> most of all when the logic itself was rewritten. A pair that isn't listed has not been cleared.</li>
              <li><b>It can list an honest pair,</b> most of all on short tasks.</li>
              <li><b>It can't say who wrote the code,</b> or who wrote it first.</li>
              <li><b>In a browser it can run Python only,</b> and it refuses files over 1 MB or nested more than 410 levels deep.</li>
            </ul>
            <p>The <a href="#/benchmarks">benchmarks</a> say how often it misses a match or lists an honest pair.</p>
          </section>
        </div>
      </div>
    </>
  );
}

/** A title on the left, and what belongs to it on the right. */
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="part"><h2>{title}</h2><div>{children}</div></section>;

export function About() {
  return (
    <div className="about">
      <ToolHead title="About CodeDNA" subtitle="A way to compare code by how it is built, made for people who have to be fair." />
      <Part title="Built around two problems">
        <p>Most classroom tools compare programs written in one language, by their text or tokens. That leaves two problems, and CodeDNA was built around them.</p>
      </Part>
      <ul className="problems">
        <li>
          <span className="scene violet"><OneMeaning /></span>
          <h3>A program that was translated from C++ to Python slips past them.</h3>
          <p><Check />CodeDNA has one neutral form for five languages.</p>
        </li>
        <li>
          <span className="scene teal"><StandsOut /></span>
          <h3>An honest pair on a short task can look alarming.</h3>
          <p><Check />CodeDNA has a ranking that asks what is usual for this class.</p>
        </li>
      </ul>
      <Part title="What it is made of">
        <p>The matching is written from scratch:</p>
        <ul className="made-of">
          <li><Kept />Winnowed fingerprints</li><li><SharedRun />Greedy String Tiling</li>
          <li><SameShape />Subtree hashing</li><li><Linked />Union-find groups</li>
        </ul>
        <p>Only the parsers come from elsewhere. It was measured against JPlag and Dolos on public sets of programs, and the <a href="#/benchmarks">results</a> include the ones that don't flatter it.</p>
      </Part>
      <section className="candid">
        <h2>It never gives a verdict.</h2>
        <p>It shows evidence, says how sure it can be, and leaves the decision to a person.</p>
      </section>
      <Part title="Who made it">
        <p>CodeDNA is designed and built by Sandeep Rout. The <a href={SOURCE}>source code</a> is public.</p>
      </Part>
    </div>
  );
}

const POINTS: { tint: string; icon: ReactNode; title: string; says: string }[] = [
  { tint: "violet", icon: <Lock />, title: "Nothing is uploaded", says: "The engine works in your browser. No server takes your code." },
  { tint: "pink", icon: Unwatched, title: "No analytics", says: "And no outside fonts or scripts. Every other address is blocked." },
  { tint: "amber", icon: Laptop, title: "Saved only here", says: "Classes and templates are kept in this browser, and you can delete them." },
  { tint: "teal", icon: Sealed, title: "Programs run sealed", says: "Python runs only when you ask, and can't reach your files or the internet." },
];

export function Privacy() {
  return (
    <>
      <ToolHead title="Privacy" subtitle="Your students' code stays on your computer. This is how, and what that means for you." />
      <ul className="points" aria-label="In short">
        {POINTS.map((p) => <li key={p.title} className={`tint-${p.tint}`}><span className="tool-icon">{p.icon}</span><b>{p.title}</b><span>{p.says}</span></li>)}
      </ul>
      <Part title="Nothing is sent">
        <p>The whole engine is downloaded to your browser, once, and works there. The site has no server that takes code, no accounts, no analytics and no outside fonts or scripts. Its security policy tells the browser to block any other address, so even a mistake in this site couldn't send your files elsewhere.</p>
      </Part>
      <Part title="What is kept in this browser">
        <ul>
          <li>Classes you check, with their code, results, marks, notes and tests.</li>
          <li>Templates you add, and your choice of a dark or light page.</li>
        </ul>
        <p>Programs you paste into the two-program tools are not kept at all. They are gone when you leave the page.</p>
      </Part>
      <Part title="Who else can see it">
        <p>Anyone who uses the same browser profile on this computer can open your saved classes. On a shared computer, save the class to a file, then delete it here.</p>
      </Part>
      <Part title="Deleting">
        <p>Open a class and choose Delete class, or delete a template on its page. Clearing this site's data in the browser's settings removes everything at once. The browser may also clear it by itself when space runs low, so keep a backup file of anything that matters.</p>
      </Part>
      <Part title="Running programs">
        <p>Python programs run only when you ask, each in a sealed frame that can't reach your files, your saved classes or the internet.</p>
      </Part>
    </>
  );
}
