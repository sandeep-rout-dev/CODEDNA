/** The pairs of a class as a spreadsheet (CSV). engine/codedna/cli.py writes the same columns. */
import { type ClassResult, pairKey } from "../engine/types";
import { STATUS } from "../components/words";
import type { Review } from "./db";

const ABOUT = "Scores are evidence for a person to review. They are not a judgement about any student.";

/**
 * One cell. A spreadsheet runs text that begins like a formula, and a name comes from a student's
 * file, so such text gets a ' in front. Numbers are ours and stay numbers.
 */
export function cell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return value.toFixed(4);
  const safe = /^\s*[=+\-@＝＋－＠]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(result: ClassResult, reviews: Record<string, Review>, withNotes: boolean): string {
  const { earlier } = result; // its pairs follow the class's own
  const copies = new Map(earlier?.copies.map((c) => [c.name, c]));
  const rows: (string | number | null)[][] = [
    [ABOUT],
    ["Submission A", "Submission B", "Score", "Stands out by", "Listed for review", "Your mark", ...(earlier ? ["Earlier class"] : []), ...(withNotes ? ["Note"] : [])],
    ...[...result.pairs, ...(earlier?.pairs ?? [])].map((p) => {
      const mark = reviews[pairKey(p.a, p.b)];
      const copy = copies.get(p.b);
      return [p.a, copy?.was ?? p.b, p.score, p.standout, p.review ? "Yes" : "No", STATUS[mark?.status ?? "none"],
              ...(earlier ? [copy?.from ?? ""] : []), ...(withNotes ? [mark?.note ?? ""] : [])];
    }),
  ];
  // The mark at the start tells Excel that the file is UTF-8.
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
