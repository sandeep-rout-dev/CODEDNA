/** Docs, About and Privacy. */
import { TOOLS } from "../ui/tools";

const HOW: Record<string, string> = {
  similarity: "Paste or upload two programs. The outer ring is structure: how much of both syntax trees is the same, wherever it stands. The middle ring is token order: the longest runs both share, and how many fingerprints they have in common. For Python, both can also be run on the same inputs, which fills the inner ring.",
  "cross-language": "The same comparison for two different languages. Matching blocks are numbered, and choosing one marks it in both programs.",
  batch: "Add a zip or a folder with one folder or file per student. Pairs are ranked by how far they rise above what those two usually score in the class, so a task where everyone writes the same thing doesn't flood the list. The heatmap shows every pair at once, and marks those that were not compared in full.",
  graph: "Submissions that score at least the slider's value are linked, and chains of links make groups. If you added submission times, arrows show which one came in earlier. They don't show who wrote the code.",
  tester: "Write inputs and, if you like, the expected answers. Every student's Python program runs on them in a sealed part of the browser. A rare wrong answer shared by two students is pointed out, because one misunderstanding can cause it too.",
  explain: "Each reason comes from something the engine measured and names its lines. Your marks and notes are kept beside it, and a report can be printed with either name hidden.",
  templates: "Code you gave everyone is left out before anything is compared. Large pieces are found even where students renamed things or translated them. Save it here once and Batch Check offers it.",
};

export function Docs() {
  return (
    <div className="prose">
      <h1 className="tool-title">How it works</h1>
      <p className="lead text-soft">What each tool does, and the methods behind the score.</p>
      <h2>The tools</h2>
      {TOOLS.map((t) => <section key={t.id}><h3><a href={`#${t.path}`}>{t.label}</a></h3><p>{HOW[t.id]}</p></section>)}
      <h2>The methods</h2>
      <h3>One neutral form</h3>
      <p>Each program is parsed, then rewritten as a tree that is the same for all five languages. Names, layout and literal values are dropped. Loops of every kind become one kind of loop, and code that has no effect is taken out.</p>
      <h3>Comments and messages</h3>
      <p>Comments and printed messages are compared apart from the code. Sharing them can add a little to a score and never lowers it, and the page says how much was added.</p>
      <h3>Structure: subtree hashing</h3>
      <p>Every subtree gets a number worked out from its shape. Equal numbers mean equal shapes, so a function that moved to another place still matches.</p>
      <h3>Token order: tiling and fingerprints</h3>
      <p>Greedy String Tiling finds the longest runs of tokens that both programs share, without counting any token twice. Winnowing keeps a small sample of overlapping pieces as fingerprints, so a class of more than about 316 can be searched without comparing every pair in full.</p>
      <h3>Groups: union-find</h3>
      <p>Links above the chosen score are joined into groups in almost constant time each, which is why the slider answers at once.</p>
      <h2>What it can't do</h2>
      <ul>
        <li>It can miss a match, most of all when the logic itself was rewritten. A pair that isn't listed has not been cleared.</li>
        <li>It can list an honest pair, most of all on short tasks.</li>
        <li>It can't say who wrote the code, or who wrote it first.</li>
        <li>In a browser it can run Python only, and it refuses files over 1 MB or nested more than 410 levels deep.</li>
      </ul>
      <p>The <a href="#/benchmarks">benchmarks</a> say how often each of these happens.</p>
    </div>
  );
}

export function About() {
  return (
    <div className="prose">
      <h1 className="tool-title">About CodeDNA</h1>
      <p className="lead text-soft">A way to compare code by how it is built, made for people who have to be fair.</p>
      <p>Most classroom tools compare programs written in one language, by their text or tokens. A program that was translated from C++ to Python slips past them, and an honest pair on a short task can look alarming. CodeDNA was built around those two problems: one neutral form for five languages, and a ranking that asks what is usual for this class.</p>
      <p>The matching is written from scratch: winnowed fingerprints, Greedy String Tiling, subtree hashing and union-find groups. Only the parsers come from elsewhere. It was measured against JPlag and Dolos on public sets of programs, and the <a href="#/benchmarks">results</a> include the ones that don't flatter it.</p>
      <p>It never gives a verdict. It shows evidence, says how sure it can be, and leaves the decision to a person.</p>
      <h2>Who made it</h2>
      <p>CodeDNA is designed and built by Sandeep Rout. The <a href="https://github.com/sandeep-rout-dev/CODEDNA">source code</a> is public.</p>
    </div>
  );
}

export function Privacy() {
  return (
    <div className="prose">
      <h1 className="tool-title">Privacy</h1>
      <p className="lead text-soft">Your students' code stays on your computer. This is how, and what that means for you.</p>
      <h2>Nothing is sent</h2>
      <p>The whole engine is downloaded to your browser, once, and works there. The site has no server that takes code, no accounts, no analytics and no outside fonts or scripts. Its security policy tells the browser to block any other address, so even a mistake in this site couldn't send your files elsewhere.</p>
      <h2>What is kept in this browser</h2>
      <ul>
        <li>Classes you check, with their code, results, marks, notes and tests.</li>
        <li>Templates you add, and your choice of a dark or light page.</li>
      </ul>
      <p>Programs you paste into the two-program tools are not kept at all. They are gone when you leave the page.</p>
      <h2>Who else can see it</h2>
      <p>Anyone who uses the same browser profile on this computer can open your saved classes. On a shared computer, save the class to a file, then delete it here.</p>
      <h2>Deleting</h2>
      <p>Open a class and choose Delete class, or delete a template on its page. Clearing this site's data in the browser's settings removes everything at once. The browser may also clear it by itself when space runs low, so keep a backup file of anything that matters.</p>
      <h2>Running programs</h2>
      <p>Python programs run only when you ask, each in a sealed frame that can't reach your files, your saved classes or the internet.</p>
    </div>
  );
}
