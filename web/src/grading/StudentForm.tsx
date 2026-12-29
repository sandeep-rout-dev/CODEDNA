/** One student's mark: a value for each part, a comment, and the total. Give it a `key` per student. */
import { useEffect, useId, useRef, useState } from "react";
import { day } from "../components/words";
import { deleteComment, listComments, type MarkChange, putComment, type SavedComment } from "../store/db";
import type { TestResults } from "../tester/types";
import { given, type MarkBook, outOf, type Part, show, totalOf, worth } from "./marks";
import { PointsField } from "./PointsField";

const WAIT = 500; // milliseconds after typing stops
export const LONGEST = 5_000; // characters of a comment

export function StudentForm({ student, book, results, stale, onMark }: {
  student: string; book: MarkBook; results: TestResults | null;
  /** The tests were changed after the run that these points come from. */
  stale: boolean; onMark(change: MarkChange): void;
}) {
  const mark = book.marks[student];
  const total = totalOf(book, results, student);
  return (
    <div className="student-mark">
      {book.parts.map((part) => <PartField key={part.id} part={part} student={student} book={book} results={results} stale={stale} onMark={onMark} />)}
      <Comment text={mark?.comment ?? ""} onChange={(comment) => onMark({ comment })} />
      <p className="mark-total" role="status"><b>{`${show(total.points)} of ${show(outOf(book.parts))}`}</b>{!total.complete && <span className="quiet"> so far: not every part has a value</span>}</p>
    </div>
  );
}

function PartField({ part, student, book, results, stale, onMark }: {
  part: Part; student: string; book: MarkBook; results: TestResults | null; stale: boolean; onMark(change: MarkChange): void;
}) {
  const id = useId();
  const value = book.marks[student]?.values[part.id];
  const got = given(part, book.marks[student], results, student);
  const name = part.name || "Part without a name";
  const set = (next: number | string | null) => onMark({ values: { [part.id]: next } });
  if (part.kind === "levels") return (
    <fieldset className="mark-part">
      <legend>{name}</legend>
      <div className="level-choice">
        {part.levels.map((l) => (
          <label key={l.id}><input type="radio" name={id} checked={value === l.id} onChange={() => set(l.id)} /> {l.name || "Level"} <b>{show(l.points)}</b></label>
        ))}
        {got.points !== null && <button type="button" className="link" aria-label={`Clear ${name}`} onClick={() => set(null)}>Clear</button>}
      </div>
    </fieldset>
  );
  const { tests } = got;
  const gives = tests && "points" in tests ? tests : null;
  return (
    <div className="mark-part">
      <span className="part-name">{name}</span>
      <PointsField label={name} value={typeof value === "number" ? value : null} most={worth(part)} onChange={set}
                   placeholder={got.from === "tests" ? show(got.points!) : undefined} after={<span>of {show(part.points)}</span>} />
      {tests && (
        <p className="quiet">
          {gives ? `${gives.passed} of ${gives.counted} tests passed, in the run of ${day(results!.ranAt)}.` : `${(tests as { why: string }).why} Type the points, or leave it empty.`}
          {gives && stale && " Your tests have changed since that run."}
          {gives && got.from === "typed" && <> Typed by you. <button type="button" className="link" onClick={() => set(null)}>{`Use the tests' ${show(gives.points)}`}</button></>}
        </p>
      )}
    </div>
  );
}

function Comment({ text, onChange }: { text: string; onChange(text: string): void }) {
  const [now, setNow] = useState(text);
  const [own, setOwn] = useState<SavedComment[]>([]);
  const [problem, setProblem] = useState(false);
  const typing = useRef<{ text: string; timer: number } | null>(null);
  const saved = useRef(text);
  const save = useRef(onChange);
  save.current = onChange;
  const flush = () => {
    if (!typing.current) return;
    clearTimeout(typing.current.timer);
    saved.current = typing.current.text;
    typing.current = null;
    save.current(saved.current);
  };
  useEffect(() => void listComments().then(setOwn, () => {}), []);
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", hide); // the tab may be closed next
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
  useEffect(() => { // written in another tab; never under the teacher's hands
    if (typing.current || text === saved.current) return;
    saved.current = text;
    setNow(text);
  }, [text]);
  const type = (next: string) => {
    setNow(next);
    if (typing.current) clearTimeout(typing.current.timer);
    typing.current = { text: next, timer: window.setTimeout(flush, WAIT) };
  };
  const attempt = (work: Promise<unknown>) => work.then(() => setProblem(false), () => setProblem(true));
  const keep = () => {
    const comment = { id: crypto.randomUUID(), text: now.trim(), createdAt: new Date().toISOString() };
    setOwn([...own, comment]);
    void attempt(putComment(comment));
  };
  return (
    <div className="mark-comment">
      <label>Comment
        <textarea rows={4} maxLength={LONGEST} value={now} onChange={(e) => type(e.target.value)} onBlur={flush} />
      </label>
      {now.trim() && !own.some((c) => c.text === now.trim()) && <button type="button" className="link" onClick={keep}>Save this comment to use it again</button>}
      {problem && <p className="notice bad" role="alert">Your saved comments could not be changed. This browser may have no room left.</p>}
      {own.length > 0 && (
        <details open>
          <summary>{`Saved comments (${own.length})`}</summary>
          <ul className="saved-comments">
            {own.map((c) => (
              <li key={c.id}>
                <button type="button" className="small" title={c.text} onClick={() => type(now.trim() ? `${now.trimEnd()}\n${c.text}` : c.text)}>{c.text.length > 60 ? `${c.text.slice(0, 57)}…` : c.text}</button>
                <button type="button" className="link" aria-label={`Delete the saved comment: ${c.text.slice(0, 60)}`} onClick={() => { setOwn(own.filter((x) => x !== c)); void attempt(deleteComment(c.id)); }}>Delete</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
