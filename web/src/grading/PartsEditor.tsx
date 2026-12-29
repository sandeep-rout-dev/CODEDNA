/** The parts of the mark: what they are called, what they are worth, and how each is given. */
import { useEffect, useState } from "react";
import { Confirm } from "../components/Confirm";
import { plural } from "../components/words";
import type { Kind } from "../intake/read";
import { type ClassInfo, getMarks, listClasses } from "../store/db";
import type { TestResults } from "../tester/types";
import { Plus } from "../ui/icons";
import { copyParts, type MarkBook, marked, MOST_LEVELS, MOST_PARTS, MOST_POINTS, newPart, outOf, type Part, type PartKind, show } from "./marks";
import { PointsField } from "./PointsField";

const KINDS: [PartKind, string][] = [["tests", "From your tests"], ["levels", "Levels"], ["number", "A number I type"]];

export function PartsEditor({ id, kind, book, results, onParts }: {
  id: string; kind: Kind; book: MarkBook; results: TestResults | null; onParts(parts: Part[]): void;
}) {
  const { parts } = book;
  const [asking, setAsking] = useState<{ question: string; yes: string; act(): void } | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [others, setOthers] = useState<ClassInfo[]>([]);
  useEffect(() => void listClasses().then((all) => setOthers(all.filter((c) => c.id !== id)), () => {}), [id]);

  const put = (part: Part) => onParts(parts.map((p) => (p.id === part.id ? part : p)));
  /** Asks first when students already have something for this part. */
  const careful = (part: Part, question: string, yes: string, act: () => void) =>
    (marked(book, part.id) ? setAsking({ question: `${plural(marked(book, part.id), "student")} already ${marked(book, part.id) === 1 ? "has" : "have"} a value for "${part.name || "this part"}". ${question}`, yes, act }) : act());
  const add = (as: PartKind) => onParts([...parts, newPart(as)]);
  const takeOver = async (from: string) => {
    setSaid(null);
    const copied = copyParts((await getMarks(from)).parts, kind === "text");
    if (!copied.length) return setSaid("That class has no parts that fit here.");
    const act = () => onParts(copied);
    const given = Object.values(book.marks).filter((m) => Object.keys(m.values).length).length;
    if (given) setAsking({ question: `${plural(given, "student")} already ${given === 1 ? "has" : "have"} marks here. Other parts take their values away.`, yes: "Use the other parts", act });
    else act();
  };

  return (
    <div className="mark-parts">
      {parts.length === 0 && <p className="quiet">A mark is made of parts. Add the first one, such as what your tests found, or a level for style.</p>}
      <ul aria-label="Parts of the mark">
        {parts.map((part) => (
          <li key={part.id} aria-label={part.name || "A part without a name"}>
            <div className="mark-part-head">
              <input aria-label="Name of the part" value={part.name} maxLength={80} placeholder="Name, such as Style" onChange={(e) => put({ ...part, name: e.target.value })} />
              {part.kind !== "levels" ? (
                <PointsField label={`Points for ${part.name || "this part"}`} value={part.points} most={MOST_POINTS} empty={false} onChange={(points) => points !== null && put({ ...part, points })} after={<span>points</span>} />
              ) : <span className="quiet">{`${show(outOf([part]))} points at most`}</span>}
              <span className="kind">{KINDS.find(([k]) => k === part.kind)![1]}</span>
              <button type="button" className="text" aria-label={`Remove ${part.name || "this part"}`}
                      onClick={() => careful(part, "Removing it takes them away.", "Remove it", () => onParts(parts.filter((p) => p.id !== part.id)))}>Remove</button>
            </div>
            {part.kind === "levels" && <Levels part={part} onChange={put} careful={(question, act) => careful(part, question, "Remove the level", act)} />}
            {part.kind === "tests" && <EachTest part={part} results={results} onChange={put} />}
            {marked(book, part.id) > 0 && <p className="quiet">{`${plural(marked(book, part.id), "student")} already ${marked(book, part.id) === 1 ? "has" : "have"} a value here. Other points change their totals.`}</p>}
            {part.kind !== "levels" && marked(book, part.id) > 0 && Object.values(book.marks).some((m) => Number(m.values[part.id]) > part.points) && (
              <p className="warn">Some students have more than that. They now count as {show(part.points)}.</p>
            )}
          </li>
        ))}
      </ul>
      {parts.length > 0 && <p className="mark-total"><b>Out of {show(outOf(parts))}</b></p>}
      <div className="actions">
        {parts.length < MOST_PARTS && KINDS.filter(([k]) => k !== "tests" || (kind !== "text" && !parts.some((p) => p.kind === "tests"))).map(([k, label]) => (
          <button key={k} type="button" className="small" onClick={() => add(k)}><Plus size={15} />{label}</button>
        ))}
        {others.length > 0 && (
          <label className="take-over">Or use the parts of{" "}
            <select value="" onChange={(e) => void takeOver(e.target.value)}>
              <option value="">another class…</option>
              {others.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </label>
        )}
      </div>
      {said && <p className="notice" role="status">{said}</p>}
      {asking && <Confirm question={asking.question} yes={asking.yes} no="Keep it" onNo={() => setAsking(null)} onYes={() => { asking.act(); setAsking(null); }} />}
    </div>
  );
}

function Levels({ part, onChange, careful }: { part: Extract<Part, { kind: "levels" }>; onChange(part: Part): void; careful(question: string, act: () => void): void }) {
  const put = (levels: typeof part.levels) => onChange({ ...part, levels });
  return (
    <ul className="levels" aria-label={`Levels of ${part.name || "this part"}`}>
      {part.levels.map((level, i) => (
        <li key={level.id}>
          <input aria-label={`Name of level ${i + 1}`} value={level.name} maxLength={80} onChange={(e) => put(part.levels.with(i, { ...level, name: e.target.value }))} />
          <PointsField label={`Points for level ${i + 1}`} value={level.points} most={MOST_POINTS} empty={false} onChange={(points) => points !== null && put(part.levels.with(i, { ...level, points }))} />
          {part.levels.length > 1 && <button type="button" className="text" aria-label={`Remove level ${level.name || i + 1}`} onClick={() => careful(`Whoever has "${level.name}" will need another level.`, () => put(part.levels.toSpliced(i, 1)))}>Remove</button>}
        </li>
      ))}
      {part.levels.length < MOST_LEVELS && <li><button type="button" className="link" onClick={() => put([...part.levels, { id: crypto.randomUUID(), name: "", points: 0 }])}>Add a level</button></li>}
    </ul>
  );
}

/** Points for each test, for those who want hard tests to count more. */
function EachTest({ part, results, onChange }: { part: Extract<Part, { kind: "tests" }>; results: TestResults | null; onChange(part: Part): void }) {
  if (!results) return <p className="quiet">Write tests with expected answers in the Tests tab and run them. The points then come by themselves.</p>;
  const { tests } = results.settings;
  const counts = (i: number) => results.references[i]?.from === "teacher";
  const each = part.each?.length === tests.length ? part.each : null;
  if (!each) return (
    <p className="quiet">Every test with an expected answer counts the same.{" "}
      <button type="button" className="link" onClick={() => onChange({ ...part, each: tests.map((_, i) => (counts(i) ? 1 : 0)) })}>Give each test its own points</button></p>
  );
  return (
    <>
      <p className="quiet">The points of the passed tests are scaled to the {show(part.points)} points of this part.{" "}
        <button type="button" className="link" onClick={() => onChange({ ...part, each: null })}>Count all the same</button></p>
      <ul className="levels" aria-label="Points for each test">
        {tests.map((t, i) => counts(i) && (
          <li key={i}><span>Test {i + 1} <code>{t.input.trim().split("\n")[0].slice(0, 30) || "no input"}</code></span>
            <PointsField label={`Points for test ${i + 1}`} value={each[i]} most={MOST_POINTS} empty={false} onChange={(points) => points !== null && onChange({ ...part, each: each.with(i, points) })} /></li>
        ))}
      </ul>
    </>
  );
}
