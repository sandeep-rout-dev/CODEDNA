/** Docs, About and Privacy. */
import { COMPANY_ASKED } from "../writing/clearer";
import type { ReactNode } from "react";
import { SOURCE } from "../components/Footer";
import { Check, Lock, Right } from "../ui/icons";
import { Pipeline } from "../ui/Pipeline";
import { ToolHead } from "../ui/ToolPage";
import { type ToolId, TOOLS } from "../ui/tools";
import { OnThisPage, place } from "./OnThisPage";
import { Apart, Kept, Laptop, Linked, OneForm, OneMeaning, SameShape, Sealed, SharedRun, StandsOut, Unwatched } from "./pictures";

const HOW: Record<ToolId, string> = {
  similarity: "Paste or upload two programs. The outer ring is structure: how much of both syntax trees is the same, wherever it stands. The middle ring is token order: the longest runs both share, and how many fingerprints they have in common. Programs in Python, JavaScript, TypeScript, Java, C and C++ can also be run on the same inputs, which fills the inner ring.",
  "cross-language": "The same comparison for two different languages. Matching blocks are numbered, and choosing one marks it in both programs.",
  batch: "Add a zip or a folder with one folder or file per student. Pairs are ranked by how far they rise above what those two usually score in the class, so a task where everyone writes the same thing doesn't flood the list. The heatmap shows every pair at once, and marks those that were not compared in full. You can add classes from earlier years: their matches get a list of their own and change nothing else. The results can be exported to a spreadsheet. The Marks tab adds up a mark from your tests, levels and numbers, keeps comments to use again, and fills in the file that Moodle or Canvas gave you. A similarity score is never part of a mark.",
  graph: "Submissions that score at least the slider's value are linked, and chains of links make groups. If you added submission times, arrows show which one came in earlier. They don't show who wrote the code.",
  tester: "Write inputs and, if you like, the expected answers. Every student's program runs on them in a sealed part of the browser, if it is in Python, JavaScript, TypeScript, Java, C or C++. TypeScript's types are not checked. C and C++ need a compiler of about 25 MB and Java one of about 5 MB, which is downloaded once. A C++ program that throws an exception can't be run further. If a program needs something that isn't there, such as a package or a web page, the page says so and counts it as neither right nor wrong. A rare wrong answer shared by two students is pointed out, because one misunderstanding can cause it too.",
  explain: "Each reason comes from something the engine measured, and points to the lines where it can. Your marks and notes are kept beside it, and a report can be printed with either name hidden. Find on GitHub looks for up to three lines you choose in public code: it finds exact lines only, so nothing found doesn't mean original.",
  templates: "Code you gave everyone is left out before anything is compared. Large pieces are found even where students renamed things or translated them. Save it here once and Batch Check offers it.",
  text: "Both texts are read as lists of words, without capitals or punctuation. Passages with at least 12 words in common are marked, also when a few words inside them differ. The score is the share of the shorter text that is also in the other. Quotations are shown apart and don't count, and a list of references is left out. A whole class of essays goes into Batch Check.",
  writing: "Spelling and grammar are checked by Harper, a free checker for English that is downloaded once, about 8 MB, and then works on your computer. It knows Indian, British, American, Australian and Canadian English. Names that it doesn't know are listed apart. It misses mistakes and can be wrong, so nothing changes until you press Change.",
};

const METHODS: { title: string; picture: ReactNode; says: string }[] = [
  { title: "One neutral form", picture: <OneForm />,
    says: "Each program is parsed, then rewritten as a tree made of the same few parts for all ten languages. Names, layout and literal values are dropped. Loops of every kind become one kind of loop, and code that has no effect is taken out." },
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
  { title: "The tools", within: TOOLS.map((t) => t.label) }, { title: "Step by step" }, { title: "The methods", within: METHODS.map((m) => m.title) },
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

          <h2 {...place("Step by step")}>Step by step</h2>
          <Pipeline />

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
              <li><b>In essays it finds the same words, not the same thoughts.</b> A text that was written again in other words, or translated, is not found.</li>
              <li><b>In a browser it can run only Python, JavaScript, TypeScript, Java, C and C++,</b> and it refuses files over 1 MB or nested more than 410 levels deep.</li>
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
          <p><Check />CodeDNA has one neutral form for ten languages.</p>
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
  { tint: "violet", icon: <Lock />, title: "Students' code stays here", says: "The engine works in your browser. Comparing sends nothing anywhere. Find on GitHub shows what it would send, and asks every time." },
  { tint: "pink", icon: Unwatched, title: "No analytics", says: "And no outside fonts or scripts. Every other address is blocked." },
  { tint: "amber", icon: Laptop, title: "Saved in this browser", says: "Classes are kept only here. Templates too, unless you put one in an account." },
  { tint: "teal", icon: Sealed, title: "Programs run sealed", says: "Programs run only when you ask, and can't reach your files or the internet." },
];

export function Privacy() {
  return (
    <>
      <ToolHead title="Privacy" subtitle="Your students' code stays on your computer unless you choose to send a few lines. This is how, and what that means for you." />
      <ul className="points" aria-label="In short">
        {POINTS.map((p) => <li key={p.title} className={`tint-${p.tint}`}><span className="tool-icon">{p.icon}</span><b>{p.title}</b><span>{p.says}</span></li>)}
      </ul>
      <Part title="Comparing sends nothing">
        <p>This is true for programs and for essays. The whole engine is downloaded to your browser and works there. The part that reads C#, TypeScript, Go, PHP or Kotlin follows when a program first needs it, and so do the C and C++ compiler, about 25 MB, the readers of PDF files and the English checker, about 8 MB. Your students' programs, names, results and notes are never sent to our server, with or without an account. The site has no analytics and no outside fonts or scripts, and its security policy tells the browser to block every other address.</p>
        <p>Like every website, this one is delivered by a host, Vercel, which sees the internet address of each visit.</p>
      </Part>
      <Part title="What you can choose to send: Find on GitHub">
        <p>On a student's program you can look for a few lines in public code. This is off until you use it, and it asks every time.</p>
        <ul>
          <li>A window shows the exact lines first. Nothing is sent until you press <b>Send and open GitHub</b>, and then only those lines, at most three.</li>
          <li>They go from your browser to GitHub, a company owned by Microsoft, which sees them, your internet address and your GitHub account. <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub's privacy statement</a> says what it does with them. Our server gets nothing.</li>
          <li>The search stays in this browser's history, and may stay in GitHub's.</li>
          <li>Lines that seem to hold a student's name, an email address or a long number are pointed out and not ticked. This can miss some, so read the lines before you send them.</li>
        </ul>
      </Part>
      {__WORDING__ && (
        <Part title="What you can choose to send: clearer wording">
          <p>In the Writing Check you can ask an AI to suggest clearer wording for a passage of your own text. This is off until you use it, needs an account, and asks every time.</p>
          <ul>
            <li>A window shows the exact passage first. Nothing is sent until you press <b>Send this passage</b>.</li>
            <li>The passage goes through our server and Vercel's AI Gateway to {COMPANY_ASKED}, and to no other company. Your name, email address and internet address are not sent with it.</li>
            <li>Every request requires that the company doesn't keep the passage and doesn't train its AI on it. That is {COMPANY_ASKED}'s own statement, which Vercel passes on; we can't check it ourselves.</li>
            <li>Our server doesn't store the passage or the answer, and doesn't write them to a log. It keeps only how many suggestions your account used on the last day you asked.</li>
          </ul>
          <p>It is never offered for a student's work in a class.</p>
        </Part>
      )}
      <Part title="What is kept in this browser">
        <ul>
          <li>Classes you check, with their code, results, notes and tests, and the marks and comments you give. If the files came from Moodle or Canvas, the student's number there is kept too.</li>
          <li>If you compare a class with an earlier one: a copy of the earlier submissions that matched. It stays with the newer class, even if you delete the earlier one, and goes when you delete the newer class.</li>
          <li>Templates you add, comments you save to use again, words you add to the Writing Check, and the theme you chose.</li>
        </ul>
        <p>Programs and texts that you paste into the other tools are not kept at all. They are gone when you leave the page.</p>
      </Part>
      <Part title="Who else can see it">
        <p>Anyone who uses the same browser profile on this computer can open your saved classes. On a shared computer, save the class to a file, then delete it here.</p>
      </Part>
      <Part title="If you make an account">
        <p>You never need one. {__WORDING__ ? "An account does two things: it keeps the templates you choose, so that you find them on another computer, and it lets you ask for clearer wording." : "An account does one thing: it keeps the templates you choose, so that you find them on another computer."} Without one, the site sets no cookies and never asks our server about you.</p>
        <p>This is all that is stored in it:</p>
        <ul>
          <li>Your name and email address, from Google or GitHub, and the number they know you by.</li>
          <li>Templates for which you pressed <b>Keep in my account</b>.</li>
          {__WORDING__ && <li>How many suggestions for clearer wording you used on the last day you asked. Never the text.</li>}
          <li>When you logged in, and until when. A login lasts 7 days, and longer while you use it. It needs one cookie.</li>
        </ul>
        <p>Your internet address, browser details, photo and password are not stored, and your data is not sold or used for advertising. Put only your own starter code in a template, never a student's work.</p>
        <p>The data is kept in the United States, in a database run by Neon, and handled by our server at Vercel. Google or GitHub knows that you logged in here.</p>
      </Part>
      <Part title="Your account, your data">
        <p>On your account page you can download everything that is stored, or delete the account. Deleting removes it all at once. The database company can still restore the last 6 hours, and after that it is gone for good.</p>
        <p>Questions? <a href={`${SOURCE}/issues`}>Write to us on GitHub</a>. Messages there are public, so leave out anything private.</p>
      </Part>
      <Part title="Deleting what is in this browser">
        <p>Open a class and choose Delete class, or delete a template on its page. Clearing this site's data in the browser's settings removes everything at once. The browser may also clear it by itself when space runs low, so keep a backup file of anything that matters.</p>
      </Part>
      <Part title="Running programs">
        <p>Programs run only when you ask, each in a sealed frame that can't reach your files, your saved classes or the internet.</p>
      </Part>
    </>
  );
}
