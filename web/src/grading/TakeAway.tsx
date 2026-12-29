/** The marks as files: a spreadsheet, or the file from Moodle or Canvas with the marks filled in. */
import { type ReactNode, useMemo, useState } from "react";
import { fileName, saveAs } from "../components/saveAs";
import { plural } from "../components/words";
import type { Submission } from "../engine/types";
import { decode, IntakeError } from "../intake/read";
import { cell } from "../store/csv";
import type { TestResults } from "../tester/types";
import { useWork } from "../tools/useWork";
import { Save } from "../ui/classIcons";
import { type Entry, fillIn, isCanvas, type Layout, match, moodleColumns, type MoodleColumns, readCanvas, readMoodle, type Row, type System } from "./lms";
import { given, type MarkBook, outOf, show, totalOf } from "./marks";
import { readSheet, type Sheet, writeSheet } from "./sheet";

const NAMES: Record<System, string> = { moodle: "Moodle", canvas: "Canvas" };
const save = (text: string, name: string) => saveAs(new TextEncoder().encode(text), name, "text/csv;charset=utf-8");

export function toSpreadsheet(book: MarkBook, results: TestResults | null, students: string[]): string {
  const rows: (string | number | null)[][] = [
    ["Student", ...book.parts.map((p) => p.name || "Part"), "Total", "Out of", "Complete", "Comment"],
    ...students.map((s) => {
      const total = totalOf(book, results, s);
      return [s, ...book.parts.map((p) => given(p, book.marks[s], results, s).points), total.points, outOf(book.parts), total.complete ? "Yes" : "No", book.marks[s]?.comment ?? ""];
    }),
  ];
  return `\uFEFF${rows.map((r) => r.map((c) => (typeof c === "number" ? show(c) : cell(c))).join(",")).join("\r\n")}\r\n`;
}

type Props = { title: string; submissions: Submission[]; book: MarkBook; results: TestResults | null };

export function TakeAway({ title, submissions, book, results }: Props) {
  const [where, setWhere] = useState<"sheet" | System>("sheet");
  const students = submissions.map((s) => s.name);
  const finished = students.filter((s) => totalOf(book, results, s).complete).length;
  return (
    <div className="take-away">
      <div className="modes" role="group" aria-label="Where the marks go">
        {([["sheet", "Spreadsheet"], ["moodle", "Moodle"], ["canvas", "Canvas"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={where === id} onClick={() => setWhere(id)}>{label}</button>
        ))}
      </div>
      {where === "sheet" ? (
        <>
          <p>Every part, the total and your comment for each student, for Excel or Google Sheets. {finished < students.length && `${students.length - finished} of ${students.length} are not finished yet: the file says so.`}</p>
          <button type="button" className="main" onClick={() => save(toSpreadsheet(book, results, students), `${fileName(title)} marks.csv`)}><Save />Save the spreadsheet</button>
        </>
      ) : <ToSystem key={where} system={where} title={title} submissions={submissions} book={book} results={results} />}
      <p className="quiet">The file is made in this browser, and holds your students' names and marks.</p>
    </div>
  );
}

function ToSystem({ system, submissions, book, results }: Props & { system: System }) {
  const [file, setFile] = useState<{ name: string; sheet: Sheet } | null>(null);
  const work = useWork();
  const add = ([picked]: File[]) => picked && void work.run(async () => {
    const bytes = new Uint8Array(await picked.arrayBuffer());
    const text = decode(bytes);
    // Reading drops the mark at the start that tells Excel how names are written, so it is put back.
    const marked = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    const sheet = text === null ? null : readSheet(marked ? `\uFEFF${text}` : text);
    if (!sheet || sheet.rows.length < 2 || sheet.rows[0].cells.length < 2) throw new IntakeError(`${picked.name} is not a CSV file. Add the file as ${NAMES[system]} gave it to you.`);
    if (isCanvas(sheet) !== (system === "canvas"))
      throw new IntakeError(system === "canvas" ? "This is not a gradebook from Canvas: its first column should be Student." : "This is a file from Canvas. Choose Canvas above.");
    setFile({ name: picked.name, sheet });
  });
  return (
    <>
      {system === "moodle"
        ? <p>In Moodle, open the assignment's submissions and choose <b>Download grading worksheet</b>. If it isn't there, switch on <b>Offline grading worksheet</b> in the assignment's settings, under Feedback types. Add that file here.</p>
        : <p>In Canvas, open Grades and choose <b>Export</b>. Add that file here. If the assignment isn't in it, make it in Canvas first.</p>}
      <label className="button file">{work.busy ? "Reading the file…" : file ? "Add another file" : system === "moodle" ? "Add the grading worksheet" : "Add the gradebook file"}
        <input type="file" accept=".csv,.txt" onChange={(e) => { add([...e.target.files!]); e.target.value = ""; }} />
      </label>
      {work.problem && <p className="notice bad" role="alert">{work.problem}</p>}
      {file && <Fill key={file.name + file.sheet.rows.length} system={system} file={file} submissions={submissions} book={book} results={results} />}
    </>
  );
}

function Fill({ system, file: { name, sheet }, submissions, book, results }: {
  system: System; file: { name: string; sheet: Sheet }; submissions: Submission[]; book: MarkBook; results: TestResults | null;
}) {
  const [columns, setColumns] = useState<Partial<MoodleColumns>>(() => (system === "moodle" ? moodleColumns(sheet) : {}));
  const offered = useMemo(() => (system === "canvas" ? readCanvas(sheet).marks : []), [sheet, system]);
  const [assignment, setAssignment] = useState<number | null>(offered.length === 1 ? offered[0].column : null);
  const [chosen, setChosen] = useState<Record<string, string>>({}); // student -> the number that the teacher picked
  const [asIs, setAsIs] = useState(false);
  const heads = sheet.rows[0].cells.map((c, i) => c.value.trim() || `Column ${i + 1}`);

  const layout = useMemo((): Layout | null => {
    if (system === "canvas") return assignment === null ? null : readCanvas(sheet, assignment);
    const { identifier, grade, comments = null } = columns;
    return identifier === undefined || grade === undefined ? null : readMoodle(sheet, { identifier, grade, comments });
  }, [sheet, system, columns, assignment]);
  const found = useMemo(() => (layout ? match(submissions, layout) : new Map<string, Row | null>()), [layout, submissions]);

  const ask: ReactNode = system === "canvas" ? (
    <label className="field">Which assignment are these marks for?
      <select value={assignment ?? ""} onChange={(e) => setAssignment(e.target.value === "" ? null : Number(e.target.value))}>
        <option value="">Choose…</option>
        {offered.map((a) => <option key={a.column} value={a.column}>{a.name}</option>)}
      </select>
    </label>
  ) : moodleColumns(sheet).identifier === undefined || moodleColumns(sheet).grade === undefined ? (
    <div className="which-columns">
      <p>The headings are not in English. Say which column is which.</p>
      {([["identifier", "Number of the student, such as Participant 12345"], ["grade", "Grade"], ["comments", "Feedback comments (optional)"]] as const).map(([key, label]) => (
        <label key={key} className="field">{label}
          <select value={columns[key] ?? ""} onChange={(e) => setColumns({ ...columns, [key]: e.target.value === "" ? (key === "comments" ? null : undefined) : Number(e.target.value) })}>
            <option value="">Choose…</option>
            {heads.map((h, i) => <option key={i} value={i}>{h}</option>)}
          </select>
        </label>
      ))}
    </div>
  ) : null;
  if (system === "canvas" && !offered.length) return <p className="notice">There is no assignment in this file that takes marks. Make it in Canvas, then export again.</p>;
  if (!layout) return ask;
  if (!layout.rows.length) return <>{ask}<p className="notice">No student was found in this file. Check that it is the file from the right assignment, and the right columns.</p></>;

  const column = layout.marks.find((m) => m.column === (system === "canvas" ? assignment : columns.grade));
  const most = column?.most ?? null;
  const here = outOf(book.parts);
  const convert = most !== null && most !== here && !asIs;
  const rowOf = (s: string) => found.get(s) ?? layout.rows.find((r) => r.number === chosen[s]) ?? null;
  const used = new Set(submissions.map((s) => rowOf(s.name)?.number));
  const free = layout.rows.filter((r) => !used.has(r.number));
  const open = submissions.filter((s) => !found.get(s.name));
  const entries: (Entry & { student: string })[] = [];
  const left = { unfinished: 0, locked: 0, above: 0 };
  for (const { name: student } of submissions) {
    const row = rowOf(student);
    const total = totalOf(book, results, student);
    if (!row) continue;
    const points = convert ? Math.round((total.points / here) * most * 100) / 100 : total.points;
    if (!total.complete) left.unfinished++;
    else if (row.locked) left.locked++;
    else if (most !== null && points > most) left.above++;
    else entries.push({ student, row, points, comment: book.marks[student]?.comment ?? "" });
  }
  const zeros = system === "moodle" ? entries.filter((e) => e.points === 0) : [];
  const replaced = entries.filter((e) => e.row.has.mark && Number(e.row.has.mark.replace(",", ".")) !== e.points).length;
  const comments = entries.filter((e) => e.comment.trim());
  const lostComments = comments.filter((e) => e.row.has.comment).length;

  return (
    <>
      {ask}
      <p role="status"><b>{`${submissions.length - open.filter((s) => !rowOf(s.name)).length} of ${plural(submissions.length, "student")} found.`}</b> {`${plural(entries.length, "mark")} will be filled in.`}</p>
      {open.length > 0 && (
        <div className="to-choose">
          <p>These were not found for certain. Choose their row, or leave them out.</p>
          {open.map(({ name: student }) => (
            <label key={student} className="field">{student}
              <select value={chosen[student] ?? ""} onChange={(e) => setChosen({ ...chosen, [student]: e.target.value })}>
                <option value="">Leave out</option>
                {layout.rows.filter((r) => free.includes(r) || r.number === chosen[student]).map((r) => <option key={r.row} value={r.number}>{r.name ? `${r.name} (${r.number})` : r.number}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      {most !== null && most !== here && (
        <fieldset className="convert">
          <legend>{`In ${NAMES[system]} this assignment is out of ${show(most)}, and here it is out of ${show(here)}.`}</legend>
          <label><input type="radio" checked={!asIs} onChange={() => setAsIs(false)} /> Convert the marks to {show(most)}</label>
          <label><input type="radio" checked={asIs} onChange={() => setAsIs(true)} /> Put them in as they are</label>
        </fieldset>
      )}
      <ul className="notes-before">
        {left.unfinished > 0 && <li>{`${plural(left.unfinished, "student")} without a complete mark. Their rows stay as they were.`}</li>}
        {left.locked > 0 && <li>{`${plural(left.locked, "mark")} can't be changed in Moodle any more, and ${left.locked === 1 ? "is" : "are"} left as ${left.locked === 1 ? "it is" : "they are"}.`}</li>}
        {left.above > 0 && <li>{`${plural(left.above, "mark")} above ${show(most!)} would be refused, so ${left.above === 1 ? "it is" : "they are"} left out.`}</li>}
        {replaced > 0 && <li>{`${plural(replaced, "mark")} that ${replaced === 1 ? "is" : "are"} already in the file will be replaced.`}</li>}
        {lostComments > 0 && <li>{`${plural(lostComments, "comment")} already in the file will be replaced by yours.`}</li>}
        {zeros.length > 0 && <li><b>Moodle passes over a mark of 0 in this file.</b> {`Type ${zeros.length === 1 ? "it" : "them"} into Moodle yourself: ${zeros.map((e) => e.student).join(", ")}.`}</li>}
        {system === "canvas" && comments.length > 0 && <li>Canvas doesn't take comments from a file. The spreadsheet holds them, to copy from.</li>}
        {system === "moodle" && layout.comments === null && comments.length > 0 && <li>This worksheet has no column for comments, so they stay here. Switch on Feedback comments in the assignment's settings to take them along.</li>}
      </ul>
      <button type="button" className="main" disabled={!entries.length} onClick={() => save(writeSheet(fillIn(sheet, layout, column!.column, entries)), name.replace(/(\.\w+)?$/, " with marks.csv"))}><Save />Save the filled file</button>
      <p className="quiet">{system === "moodle"
        ? "Then, in Moodle, choose Upload grading worksheet. Moodle shows every change before it takes them. This was built from Moodle's own code, but has not been tried in a real Moodle yet."
        : "Then, in Canvas, choose Import in Grades. Canvas shows every change before it takes them. This was built from Canvas's own code, but has not been tried in a real Canvas yet."}</p>
    </>
  );
}
