/** The Marks tab of a class: the parts of the mark, one student after the other, everyone, and the files to take away. */
import { useId, useMemo, useState } from "react";
import { CodeView, layOut } from "../components/CodeView";
import { TextView } from "../components/TextView";
import { FindOnGitHub } from "../online/FindOnGitHub";
import type { MarkChange, SavedClass } from "../store/db";
import { type SavedTests, sameSettings } from "../tester/types";
import { Check, Left, Right } from "../ui/icons";
import { given, type MarkBook, outOf, type Part, show, totalOf } from "./marks";
import { PartsEditor } from "./PartsEditor";
import { StudentForm } from "./StudentForm";
import { TakeAway } from "./TakeAway";

type Mode = "parts" | "mark" | "class" | "files";
const NONE: never[] = [];

export function MarksTab({ saved, book, tests, onParts, onMark }: {
  saved: SavedClass; book: MarkBook; tests: SavedTests | null; onParts(parts: Part[]): void; onMark(student: string, change: MarkChange): void;
}) {
  const [mode, setMode] = useState<Mode>(book.parts.length ? "mark" : "parts");
  const results = tests?.results ?? null;
  const students = saved.submissions;
  const [at, setAt] = useState(0);
  const done = useMemo(() => new Set(students.filter((s) => totalOf(book, results, s.name).complete).map((s) => s.name)), [students, book, results]);
  const ready = book.parts.length > 0;
  const student = students[Math.min(at, students.length - 1)];
  const modes: [Mode, string][] = [["parts", "Parts of the mark"], ["mark", "Mark"], ["class", "Whole class"], ["files", "Take them away"]];
  return (
    <div className="marks-tab">
      <div className="marks-head">
        <div className="modes" role="group" aria-label="Marks">
          {modes.map(([id, label]) => <button key={id} type="button" aria-pressed={mode === id} disabled={!ready && id !== "parts"} onClick={() => setMode(id)}>{label}</button>)}
        </div>
        {ready && <p className="quiet" role="status">{`${done.size} of ${students.length} marked`}</p>}
      </div>
      {mode === "parts" || !ready ? (
        <>
          <PartsEditor id={saved.id} kind={saved.kind ?? "code"} book={book} results={results} onParts={onParts} />
          <p className="quiet">A similarity score is never part of a mark. It is a reason to look, and you decide what it means.</p>
        </>
      ) : mode === "mark" ? (
        <OneByOne saved={saved} at={at} onAt={setAt} done={done}>
          <StudentForm key={student.name} student={student.name} book={book} results={results}
                       stale={!!tests && !!results && !sameSettings(tests.settings, results.settings)} onMark={(change) => onMark(student.name, change)} />
        </OneByOne>
      ) : mode === "class" ? (
        <div className="scroll">
          <table className="class-marks">
            <thead><tr><th scope="col">Student</th>{book.parts.map((p) => <th key={p.id} scope="col" className="number">{p.name || "Part"}</th>)}<th scope="col" className="number">{`Total of ${show(outOf(book.parts))}`}</th><th scope="col">Comment</th></tr></thead>
            <tbody>
              {students.map((s, i) => {
                const total = totalOf(book, results, s.name);
                return (
                  <tr key={s.name}>
                    <th scope="row"><button type="button" className="link" onClick={() => { setAt(i); setMode("mark"); }}>{s.name}</button></th>
                    {book.parts.map((p) => {
                      const { points } = given(p, book.marks[s.name], results, s.name);
                      return <td key={p.id} className="number">{points === null ? <span className="quiet">–<span className="sr-text">no value</span></span> : show(points)}</td>;
                    })}
                    <td className="number"><b>{show(total.points)}</b>{!total.complete && <span className="quiet"> so far</span>}</td>
                    <td className="its-comment">{book.marks[s.name]?.comment}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <TakeAway title={saved.title} submissions={students} book={book} results={results} />}
    </div>
  );
}

/** A student's work with the form beside it, and the way to the next one. */
function OneByOne({ saved, at, onAt, done, children }: { saved: SavedClass; at: number; onAt(at: number): void; done: Set<string>; children: React.ReactNode }) {
  const id = useId();
  const students = saved.submissions;
  const student = students[at];
  const spans = useMemo(() => layOut(student.files), [student]);
  const shared = { name: student.name, files: student.files, spans };
  return (
    <div className="one-by-one">
      <div className="mark-side">
        <div className="who-next">
          <button type="button" className="icon" aria-label="Previous student" disabled={at === 0} onClick={() => onAt(at - 1)}><Left size={18} /></button>
          <label htmlFor={id} className="sr-text">Student</label>
          <select id={id} value={at} onChange={(e) => onAt(Number(e.target.value))}>
            {students.map((s, i) => <option key={s.name} value={i}>{s.name}{done.has(s.name) ? " ✓" : ""}</option>)}
          </select>
          <button type="button" className="icon" aria-label="Next student" disabled={at === students.length - 1} onClick={() => onAt(at + 1)}><Right size={18} /></button>
          {done.has(student.name) && <span className="marked-now"><Check size={16} />Marked</span>}
        </div>
        {children}
      </div>
      <div className="programs one">
        {!student.files.length ? <p className="notice">{student.problem ? `Nothing to show: ${student.problem}.` : "There is nothing to show for this student."}</p>
          : saved.kind === "text" ? <TextView {...shared} passages={NONE} /> : (
            <CodeView {...shared} regions={NONE} extra={<FindOnGitHub key={student.name} student={student} everyone={students} starter={saved.starter} />} />
          )}
      </div>
    </div>
  );
}
