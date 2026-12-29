/** The main results of docs/BENCHMARKS.md; a test checks that the numbers are the same. */
import { SOURCE } from "../components/Footer";
import { ToolHead } from "../ui/ToolPage";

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

/** A table whose cells are bars as well, so that the numbers and the picture are one thing. The names
 *  beside the bars and the ends of the scale are drawn from attributes: a screen reader hears the table
 *  alone. Its rows are laid out as grids, and the roles keep it a table in browsers that would forget. */
function Bars({ className, caption, head, rows, length, ends, main }: {
  className: string; caption: string; head: [name: string, hint?: string][]; rows: typeof ACCURACY;
  /** How much of its lane a value fills, in per cent. */
  length(value: string): number;
  ends: [string, string];
  /** Whether a cell is what the table is about. */
  main(row: number, column: number): boolean;
}) {
  return (
    <table role="table" className={`measured ${className}`}>
      <caption>{caption}</caption>
      <thead role="rowgroup">
        <tr role="row">{head.map(([name, hint]) => <th key={name} role="columnheader" scope="col">{name}{hint && <small> {hint}</small>}</th>)}</tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(([label, shown, ...cells], r) => (
          <tr key={label} role="row" data-row={label} data-from={ends[0]} data-to={ends[1]}>
            <th role="rowheader" scope="row">{shown}</th>
            {cells.map((c, i) => (
              <td key={i} role="cell" data-name={head[i + 1][0]} className={main(r, i) ? "main" : undefined}>
                <span className="lane"><i style={{ width: `${length(c)}%` }} /></span><b>{c}</b>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Benchmarks() {
  return (
    <div className="benchmarks" data-claims>
      <ToolHead title="How well does it work?" subtitle="CodeDNA, JPlag and Dolos were run on the same public sets of programs in December 2026. It does well on longer programs and direct translations, and is much less certain on tiny tasks." />

      <section className="panel shaded">
        <h2>Telling copies from honest work</h2>
        <figure aria-label="How often a copy outscores an honest pair, for each tool">
          <Bars className="versus" caption="How often a copy outscores an honest pair: 0.500 is guessing, 1.000 is perfect"
                head={[["Programs"], ["CodeDNA"], ["JPlag"], ["Dolos"]]} rows={ACCURACY} ends={["0.500, guessing", "1.000, perfect"]}
                length={(v) => (Number(v) - 0.5) * 200} main={(_, column) => column === 0} />
          <figcaption>JPlag and Dolos are made to compare programs within one language, so their results across languages show a missing feature, not poor quality.</figcaption>
        </figure>
      </section>

      <section className="panel">
        <h2>The newer languages</h2>
        <p><b>C# and PHP</b> were tested on 5,584 pairs that nothing had used before: 90% of the translations were found, and 4 of 2,792 unrelated pairs were flagged.</p>
        <p><b>TypeScript, Go and Kotlin are new: accuracy not measured yet.</b> No public set of translated programs was found for them.</p>
      </section>

      <section className="panel">
        <h2>Essays</h2>
        <p><b>Copied text is found almost completely:</b> 99% of it, in 1,000 pairs of web texts with copied passages. None of 1,000 unrelated pairs was marked.</p>
        <p><b>Reworded text is found in part.</b> Where a machine had shuffled and replaced words, 52% was found. In summaries, only 25%.</p>
        <p><b>Student answers are a small test:</b> 25 answers written from an article and 36 honest pairs on the same questions. A score of 0.30 or more was given to 8 of 9 copied answers, 7 of 9 lightly revised and 4 of 7 heavily revised ones, and to 1 of the 36 honest pairs.</p>
        <p>For the Writing Check no accuracy is claimed. It misses mistakes and can be wrong.</p>
      </section>

      <section className="workspace side-left">
        <div className="panel">
          <h2>Finding one copy in an honest class</h2>
          <p>The review list asks how far a pair rises above what is usual for the class. That cuts false alarms from 42% to 9% of honest pairs, but then only <strong>about half of the copies</strong> are listed.</p>
        </div>
        <div className="panel">
          <Bars className="hidden-copy" caption="One copy hidden in a class of about 16, on tiny tasks"
                head={[["Class"], ["Copy in the top 3", "more is better"], ["Copy listed for review", "more is better"], ["Honest pairs listed", "fewer is better"]]}
                rows={HIDDEN} ends={["0%", "100%"]} length={parseInt} main={(row) => row > 0} />
        </div>
      </section>

      <section className="candid">
        <h2>What this means for you</h2>
        <ul>
          <li><b>A pair that isn't listed has not been cleared.</b></li>
          <li><b>A listed pair can be a coincidence.</b> Short tasks have few sensible answers.</li>
          <li><b>The review list's rule helps other tools too.</b> With it, Dolos listed 36% of the copies and 3% of honest pairs on the Java tasks.</li>
          <li><b>Rewritten logic is mostly missed,</b> by every tool tested.</li>
          <li><b>AI-rewritten code was not tested,</b> so nothing is claimed about it.</li>
          <li><b>The sets are contest programs and very small exercises, not full coursework.</b> The Java and C++ set is derived from the Java one, and the tiny tasks number only seven.</li>
          <li><b>The score can't say who wrote the code first.</b> An estimate was tested and did no better than the submission times, so it isn't shown.</li>
        </ul>
        <p><a href={`${SOURCE}/blob/main/docs/BENCHMARKS.md`}>The full report</a> has every number, and how each was measured.</p>
      </section>
    </div>
  );
}
