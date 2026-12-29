/**
 * The files that Moodle and Canvas give out and take back. Both formats were read in the systems' own
 * code on 30 December 2026: Moodle's mod/assign/feedback/offline and gradingtable.php, and Canvas's
 * lib/gradebook_importer.rb. Nothing in a file is changed but the marks and comments of matched students.
 */
import { fill, type Sheet } from "./sheet";

export type System = "moodle" | "canvas";
export type Student = { name: string; ref?: string };
export type Row = { row: number; name: string; number: string; locked: boolean; has: { mark: string; comment: string } };

/** Where things stand in a file. `marks` are the columns that a mark can go to. */
export type Layout = {
  system: System; rows: Row[]; marks: { column: number; name: string; most: number | null }[]; comments: number | null;
};

const at = (sheet: Sheet, row: number, column: number) => sheet.rows[row]?.cells[column]?.value.trim() ?? "";
const number = (text: string) => (/^\d+(?:[.,]\d+)?$/.test(text) ? Number(text.replace(",", ".")) : null);

/** Moodle translates its headings; `columns` are then the teacher's own answers. */
export type MoodleColumns = { identifier: number; grade: number; comments: number | null };

export function moodleColumns(sheet: Sheet): Partial<MoodleColumns> {
  const heads = sheet.rows[0]?.cells.map((c) => c.value.trim().toLowerCase()) ?? [];
  const find = (name: string) => (heads.includes(name) ? heads.indexOf(name) : undefined);
  return { identifier: find("identifier"), grade: find("grade"), comments: find("feedback comments") ?? null };
}

export function readMoodle(sheet: Sheet, { identifier, grade, comments }: MoodleColumns): Layout {
  const heads = sheet.rows[0].cells.map((c) => c.value.trim().toLowerCase());
  const [name, most, open] = ["full name", "maximum grade", "grade can be changed"].map((h) => heads.indexOf(h));
  const rows = sheet.rows.flatMap((_, row): Row[] => {
    const id = /(\d+)$/.exec(at(sheet, row, identifier))?.[1];
    if (!row || !id) return [];
    return [{ row, number: id, name: name < 0 ? "" : at(sheet, row, name), locked: open >= 0 && /^no$/i.test(at(sheet, row, open)),
              has: { mark: at(sheet, row, grade), comment: comments === null ? "" : at(sheet, row, comments) } }];
  });
  const each = new Set(rows.map((r) => (most < 0 ? null : number(at(sheet, r.row, most)))));
  return { system: "moodle", rows, comments, marks: [{ column: grade, name: "Grade", most: each.size === 1 ? [...each][0] : null }] };
}

const OF_THE_STUDENT = new Set(["Student", "LastName", "FirstName", "ID", "SIS User ID", "SIS Login ID", "Section", "Integration ID", "Root Account"]);
const WORKED_OUT = /(Current|Final|Override) (Score|Points|Grade|Status)/; // Canvas works these out itself

export const isCanvas = (sheet: Sheet) => at(sheet, 0, 0) === "Student" && sheet.rows[0].cells.some((c) => c.value.trim() === "ID");

export function readCanvas(sheet: Sheet, column?: number): Layout {
  const heads = sheet.rows[0].cells.map((c) => c.value.trim());
  const id = heads.indexOf("ID");
  const possible = sheet.rows.findIndex((_, row) => row > 0 && at(sheet, row, 0).includes("Points Possible"));
  const marks = heads.flatMap((name, i) => {
    const most = possible < 0 ? "" : at(sheet, possible, i);
    // Only columns with a number in brackets are assignments; the teacher's notes have none.
    return OF_THE_STUDENT.has(name) || WORKED_OUT.test(name) || /read\s+only/i.test(most) || !/\(\d+\)$/.test(name) ? []
      : [{ column: i, name: name.replace(/\s*\(\d+\)$/, ""), most: number(most) }];
  });
  const rows = sheet.rows.flatMap((_, row): Row[] => (row && row !== possible && /^\d+$/.test(at(sheet, row, id))
    ? [{ row, number: at(sheet, row, id), name: at(sheet, row, 0), locked: false, has: { mark: column === undefined ? "" : at(sheet, row, column), comment: "" } }] : []));
  return { system: "canvas", rows, marks, comments: null };
}

/** "Das, Asha" and "asha  das" are one name; "A. Das" is another. */
const plain = (name: string) => {
  const [last, first, ...more] = name.split(",");
  return (first !== undefined && !more.length ? `${first} ${last}` : name).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
};

/** The row of each student: by the number in the submission's name, else by exactly the same name. Never a guess. */
export function match(students: Student[], { system, rows }: Pick<Layout, "system" | "rows">): Map<string, Row | null> {
  const found = new Map<string, Row | null>();
  const taken = new Set<Row>();
  const take = (student: Student, row: Row) => {
    found.set(student.name, row);
    taken.add(row);
  };
  for (const s of students) {
    const mine = rows.filter((r) => s.ref === `${system}:${r.number}`);
    if (mine.length === 1 && !taken.has(mine[0])) take(s, mine[0]);
  }
  const left = students.filter((s) => !found.has(s.name));
  for (const s of left) {
    const same = rows.filter((r) => plain(r.name) === plain(s.name) && r.name);
    const namesakes = students.filter((x) => plain(x.name) === plain(s.name));
    if (same.length === 1 && namesakes.length === 1 && !taken.has(same[0])) take(s, same[0]);
    else found.set(s.name, null);
  }
  return found;
}

export type Entry = { row: Row; points: number; comment: string };

/** Moodle keeps comments as HTML. */
const html = (text: string) => text.trim().replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replace(/\r\n|\r|\n/g, "<br>");

export function fillIn(sheet: Sheet, layout: Layout, column: number, entries: Entry[]): Sheet {
  return fill(sheet, entries.flatMap(({ row, points, comment }) => [
    { row: row.row, column, value: String(points) },
    ...(layout.comments !== null && comment.trim() ? [{ row: row.row, column: layout.comments, value: html(comment) }] : []),
  ]));
}
