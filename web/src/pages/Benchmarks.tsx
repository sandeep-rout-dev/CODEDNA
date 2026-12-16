/** The main results of docs/BENCHMARKS.md; a test checks that the numbers are the same. */
const ACCURACY: [label: string, shown: string, ...cells: string[]][] = [
  ["ConPlag template-free", "Real contest programs, Java", "0.958", "0.928", "0.908"],
  ["XLCoST, 5 languages, different programs", "Translations against unrelated programs, 5 languages", "0.992", "0.508", "0.500"],
  ["IR-Plag", "Tiny tasks, Java", "0.787", "0.556", "0.670"],
  ["Cross-language Java/C++, same task", "Tiny tasks, Java and C++", "0.735", "0.500", "0.500"],
];
const HIDDEN: typeof ACCURACY = [
  ["IR-Plag, CodeDNA now, score only", "Java, score alone", "18%", "87%", "42%"],
  ["IR-Plag, CodeDNA now, standout", "Java, the review list", "40%", "48%", "9%"],
  ["Java/C++, CodeDNA now, standout", "Java and C++, the review list", "21%", "47%", "15%"],
];

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: typeof ACCURACY }) {
  return (
    <div className="scroll">
      <table>
        <caption>{caption}</caption>
        <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={i ? "number" : undefined}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(([label, shown, ...cells]) => (
            <tr key={label} data-row={label}>
              <th scope="row">{shown}</th>
              {cells.map((c, i) => <td key={i} className="number">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Benchmarks() {
  return (
    <div data-claims>
      <h1>How well does it work?</h1>
      <p className="lead">CodeDNA, JPlag and Dolos were run on the same public sets of programs in December 2026. It does well on longer programs and direct translations, and is much less certain on tiny tasks.</p>

      <h2>Telling copies from honest work</h2>
      <Table head={["Programs", "CodeDNA", "JPlag", "Dolos"]} rows={ACCURACY}
             caption="How often a copy outscores an honest pair: 0.500 is guessing, 1.000 is perfect" />
      <p>JPlag and Dolos are made to compare programs within one language, so their results across languages show a missing feature, not poor quality.</p>

      <h2>Finding one copy in an honest class</h2>
      <Table head={["Class", "Copy in the top 3", "Copy listed for review", "Honest pairs listed"]} rows={HIDDEN}
             caption="One copy hidden in a class of about 16, on tiny tasks" />
      <p>The review list asks how far a pair rises above what is usual for the class. That cuts false alarms from 42% to 9% of honest pairs, but then only <strong>about half of the copies</strong> are listed.</p>

      <h2>What this means for you</h2>
      <ul className="how">
        <li>A pair that isn't listed has not been cleared.</li>
        <li>A listed pair can be a coincidence. Short tasks have few sensible answers.</li>
        <li>Rewritten logic is mostly missed, by every tool tested.</li>
        <li>AI-rewritten code was not tested, so nothing is claimed about it.</li>
        <li>The sets are contest programs and very small exercises, not full coursework. The Java and C++ set is derived from the Java one, and the tiny tasks number only seven.</li>
        <li>The score can't say who wrote the code first. An estimate was tested and did no better than the submission times, so it isn't shown.</li>
      </ul>
    </div>
  );
}
