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

/** Bars from a baseline that means something: guessing (0.5) or nothing. Every bar is named and
 *  numbered, so colour only points out CodeDNA; the table under it says the same. */
function Bars({ label, from, to, ends, rows }: {
  label: string; from: number; to: number; ends: [string, string]; rows: { name: string; bars: { who: string; value: number; text: string; main?: boolean }[] }[];
}) {
  return (
    <figure className="bars" aria-label={label}>
      {rows.map((row) => (
        <div key={row.name} className="bar-row">
          <p>{row.name}</p>
          {row.bars.map((b) => (
            <div key={b.who} className={`bar${b.main ? " main" : ""}`}>
              <span className="who">{b.who}</span>
              <span className="lane"><i style={{ width: `${((b.value - from) / (to - from)) * 100}%` }} /></span>
              <b>{b.text}</b>
            </div>
          ))}
        </div>
      ))}
      <figcaption aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></figcaption>
    </figure>
  );
}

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
      <h1 className="tool-title">How well does it work?</h1>
      <p className="lead">CodeDNA, JPlag and Dolos were run on the same public sets of programs in December 2026. It does well on longer programs and direct translations, and is much less certain on tiny tasks.</p>

      <h2>Telling copies from honest work</h2>
      <Bars label="How often a copy outscores an honest pair, for each tool" from={0.5} to={1} ends={["0.500, guessing", "1.000, perfect"]}
            rows={ACCURACY.map(([, name, ...cells]) => ({ name, bars: ["CodeDNA", "JPlag", "Dolos"].map((who, i) => (
              { who, value: Number(cells[i]), text: cells[i], main: i === 0 })) }))} />
      <Table head={["Programs", "CodeDNA", "JPlag", "Dolos"]} rows={ACCURACY}
             caption="How often a copy outscores an honest pair: 0.500 is guessing, 1.000 is perfect" />
      <p>JPlag and Dolos are made to compare programs within one language, so their results across languages show a missing feature, not poor quality.</p>

      <h2>Finding one copy in an honest class</h2>
      <Bars label="What the review list changes, on tiny Java tasks" from={0} to={100} ends={["0%", "100%"]}
            rows={[{ name: "Honest pairs listed (fewer is better)", at: 4 }, { name: "Copies listed (more is better)", at: 3 }].map(({ name, at }) => ({
              name, bars: [HIDDEN[1], HIDDEN[0]].map((row, i) => (
                { who: ["Review list", "Score alone"][i], value: parseInt(row[at]), text: row[at], main: i === 0 })) }))} />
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
