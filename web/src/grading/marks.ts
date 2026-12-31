/** What a mark is made of, and how it is added up. A similarity score is never part of it. */
import type { TestResults } from "../tester/types";

export type Level = { id: string; name: string; points: number };
export type Part = { id: string; name: string; points: number } & (
  /** From the class's tests. `each`: points for each test, when they don't all count the same. */
  | { kind: "tests"; each: number[] | null }
  | { kind: "levels"; levels: Level[] }
  | { kind: "number" }
);
export type PartKind = Part["kind"];

/** One student's mark. A value is a number that was typed, or the id of the level that was chosen. */
export type StudentMark = { values: Record<string, number | string>; comment: string; updatedAt: string };
export type MarkBook = { parts: Part[]; marks: Record<string, StudentMark> };
export const NO_MARKS: MarkBook = { parts: [], marks: {} };

export const MOST_POINTS = 1000;
export const MOST_PARTS = 20;
export const MOST_LEVELS = 10;

/** In hundredths, so that 0.1 and 0.2 make 0.3. */
const cents = (n: number) => Math.round(n * 100);
export const sum = (all: number[]) => all.reduce((total, n) => total + cents(n), 0) / 100;
/** With at most two decimals, and none that say nothing. */
export const show = (n: number) => String(cents(n) / 100);

/** What somebody typed: "7", "7.5" or "7,25"; null for anything else. */
export function readPoints(text: string, most: number): number | null {
  if (!/^\d{1,4}(?:[.,]\d{1,2})?$/.test(text.trim())) return null;
  const n = Number(text.trim().replace(",", "."));
  return n <= most ? n : null;
}

/** What a part is worth; for levels, the best one. */
export const worth = (part: Part) => (part.kind === "levels" ? Math.max(0, ...part.levels.map((l) => l.points)) : part.points);
export const outOf = (parts: Part[]) => sum(parts.map(worth));

export type FromTests = { points: number; passed: number; counted: number } | { why: string };

/** The points that a student's tests give. Only tests with an answer from the teacher count. */
export function fromTests(part: Extract<Part, { kind: "tests" }>, results: TestResults | null, student: string): FromTests {
  if (!results) return { why: "The tests haven't been run yet." };
  const { tests } = results.settings;
  const counted = tests.map((_, i) => i).filter((i) => results.references[i]?.from === "teacher");
  if (!counted.length) return { why: "No test has an expected answer from you." };
  if (Object.hasOwn(results.notRun, student)) return { why: `${results.notRun[student].replace(/\.$/, "")}.` };
  const ran = results.students.find((s) => s.name === student);
  if (!ran) return { why: "This program was not in the last run." };
  if (counted.some((i) => ran.cases[i].status === "not_tried" && !ran.cases.some((c) => c.status === "timeout" || c.status === "memory" || c.status === "output_limit")))
    return { why: "The run was stopped before all tests were tried." };
  const cant = counted.map((i) => ran.cases[i]).find((c) => c.status === "unsupported");
  if (cant) return { why: `${cant.message}.` };
  const weight = (i: number) => (part.each?.length === tests.length ? part.each[i] : 1);
  const all = sum(counted.map(weight));
  if (!all) return { why: "The tests that count are worth no points." };
  const passed = counted.filter((i) => ran.cases[i].passed === true);
  return { points: cents((part.points * sum(passed.map(weight))) / all) / 100, passed: passed.length, counted: counted.length };
}

/** What a part gives this student, and where that comes from. `points` is null while it has no value. */
export type Given = { points: number | null; from: "typed" | "tests" | "level" | null; tests?: FromTests };

export function given(part: Part, mark: StudentMark | undefined, results: TestResults | null, student: string): Given {
  const value = mark?.values[part.id];
  if (part.kind === "levels") {
    const level = part.levels.find((l) => l.id === value);
    return level ? { points: level.points, from: "level" } : { points: null, from: null };
  }
  const tests = part.kind === "tests" ? fromTests(part, results, student) : undefined;
  if (typeof value === "number") return { points: Math.min(value, part.points), from: "typed", tests };
  if (tests && "points" in tests) return { points: tests.points, from: "tests", tests };
  return { points: null, from: null, tests };
}

export type Total = { points: number; complete: boolean };

export function totalOf(book: MarkBook, results: TestResults | null, student: string): Total {
  const all = book.parts.map((p) => given(p, book.marks[student], results, student).points);
  return { points: sum(all.filter((n) => n !== null)), complete: all.length > 0 && all.every((n) => n !== null) };
}

/** Whether a student already has a value of their own for this part. */
export const marked = (book: MarkBook, part: string) => Object.values(book.marks).filter((m) => m.values[part] !== undefined).length;

export const newPart = (kind: PartKind): Part => {
  const id = crypto.randomUUID();
  if (kind === "tests") return { id, kind, name: "Tests", points: 10, each: null };
  if (kind === "number") return { id, kind, name: "", points: 5 };
  return { id, kind, name: "", points: 5, levels: [["Good", 5], ["Fair", 3], ["Poor", 1]].map(([name, points]) => ({ id: crypto.randomUUID(), name: String(name), points: Number(points) })) };
};

/** The same parts for another class, with ids of their own. */
export const copyParts = (parts: Part[], essays: boolean): Part[] => parts.filter((p) => !(essays && p.kind === "tests")).map((p) => ({
  ...p, id: crypto.randomUUID(), ...(p.kind === "tests" && { each: null }), ...(p.kind === "levels" && { levels: p.levels.map((l) => ({ ...l, id: crypto.randomUUID() })) }),
} as Part));
