/**
 * Backup files: gzipped JSON, {format, version, class, reviews, tests, marks}. Files made before
 * the Code Tester have no tests, and those made before marks could be given have no marks.
 *
 * A file may come from someone else, so nothing in it is trusted: every field is checked and
 * copied, unknown fields are dropped, and no part of it is ever run or given to Python as
 * anything but text.
 */
import { Gunzip, gzipSync, strToU8 } from "fflate";
import type { ClassResult, EarlierResult, FileSpan, Lines, Match, PairDetail, Span, SourceFile, Submission } from "../engine/types";
import { type Level, type MarkBook, MOST_LEVELS, MOST_PARTS, MOST_POINTS, type Part, type StudentMark } from "../grading/marks";
import { MAX_SECONDS, MAX_TESTS } from "../tester/types";
import type { CaseStatus, JudgedCase, SavedTests, TestResults, TestSettings } from "../tester/types";
import type { Review, SavedClass } from "./db";

/** The message is safe to show to the teacher. */
export class SaveFileError extends Error {}

const FORMAT = "codedna-class";
const VERSION = 1;
const MAX_BYTES = 300_000_000;

export function toFile(saved: SavedClass, reviews: Record<string, Review>, tests: SavedTests | null, marks?: MarkBook): Uint8Array {
  return gzipSync(strToU8(JSON.stringify({ format: FORMAT, version: VERSION, class: saved, reviews, tests, ...(marks && (marks.parts.length || Object.keys(marks.marks).length) && { marks }) })));
}

export function fromFile(bytes: Uint8Array, maxBytes = MAX_BYTES) {
  let content: any;
  try {
    content = JSON.parse(new TextDecoder().decode(unpack(bytes, maxBytes)));
  } catch (error) {
    if (error instanceof SaveFileError) throw error;
    throw new SaveFileError("This file is damaged or is not a CodeDNA class.", { cause: error });
  }
  if (content?.format !== FORMAT) throw new SaveFileError("This file is not a CodeDNA class.");
  if (content.version > VERSION)
    throw new SaveFileError("This file was saved by a newer version of CodeDNA. Reload the page to update, then try again.");
  try {
    const opened = readClass(content.class);
    const names = new Set(opened.submissions.map((s) => s.name));
    return {
      class: opened, reviews: record(content.reviews, readReview),
      tests: maybe(content.tests ?? null, (t) => readTests(t, names)),
      marks: maybe(content.marks ?? null, (m) => readMarks(m, names)),
    };
  } catch (error) {
    throw new SaveFileError("This file is damaged, so it was not opened.", { cause: error });
  }
}

function unpack(bytes: Uint8Array, maxBytes: number): Uint8Array {
  const parts: Uint8Array[] = [];
  let size = 0;
  let finished = false;
  const stream = new Gunzip((part, final) => {
    size += part.length;
    if (size > maxBytes) throw new SaveFileError("This file is too large to open.");
    parts.push(part);
    finished ||= final;
  });
  for (let at = 0; at < bytes.length; at += 65_536)
    stream.push(bytes.subarray(at, at + 65_536), at + 65_536 >= bytes.length);
  if (!finished) throw new Error("The file is incomplete");
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

// --- Checks: each returns a clean copy, or throws. ---

function ok(condition: unknown, what: string): asserts condition {
  if (!condition) throw new Error(`Bad ${what}`);
}
const text = (v: unknown) => (ok(typeof v === "string", "text"), v);
const number = (v: unknown) => (ok(typeof v === "number" && Number.isFinite(v), "number"), v);
const time = (v: unknown) => (ok(!Number.isNaN(Date.parse(text(v))), "time"), v as string);
const maybe = <T>(v: unknown, read: (v: unknown) => T) => (v === null ? null : read(v));
const list = <T>(v: unknown, read: (v: any) => T): T[] => (ok(Array.isArray(v), "list"), v.map(read));
const record = <T>(v: unknown, read: (v: any) => T): Record<string, T> => {
  ok(v && typeof v === "object" && !Array.isArray(v), "record");
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, read(x)]));
};

const readFile = (v: any): SourceFile => ({ path: text(v.path), text: text(v.text) });
const readSubmission = (v: any): Submission => ({
  name: text(v.name), files: list(v.files, readFile), submittedAt: maybe(v.submittedAt, time),
  ...(v.problem !== undefined && { problem: text(v.problem) }),
  ...(v.ref !== undefined && { ref: text(v.ref) }),
});
const readLines = (v: unknown): Lines => {
  const [first, last, ...more] = list(v, number);
  ok(Number.isInteger(first) && Number.isInteger(last) && first >= 1 && last >= first && !more.length, "lines");
  return [first, last];
};
const readRanges = (v: unknown) => {
  const ranges = list(v, readLines);
  ok(ranges.length, "ranges");
  return ranges;
};
const readSpan = (v: any): FileSpan => {
  const [first, last] = readLines([v.first, v.last]);
  return { path: text(v.path), first, last };
};
const readSpanOf = (v: unknown): Span => {
  const [from, to] = two(v);
  ok(Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to >= from, "characters");
  return [from, to];
};
const two = (v: unknown): [number, number] => {
  const both = list(v, number);
  ok(both.length === 2, "two numbers");
  return both as [number, number];
};
const readMatch = (v: any): Match => ({
  a: readRanges(v.a), b: readRanges(v.b), size: number(v.size),
  ...(v.charsA !== undefined && { charsA: list(v.charsA, readSpanOf), charsB: list(v.charsB, readSpanOf) }),
});
const readDetail = (v: any): PairDetail => ({
  summary: text(v.summary),
  reasons: list(v.reasons, (r) => ({ code: text(r.code), text: text(r.text), a: list(r.a, readLines), b: list(r.b, readLines) })),
  regions: list(v.regions, readMatch),
  filesA: list(v.filesA, readSpan),
  filesB: list(v.filesB, readSpan),
  ...(v.signals === undefined ? {} : { signals: { structure: maybe(v.signals.structure, number), tokens: number(v.signals.tokens), added: number(v.signals.added) } }),
  ...(v.text !== undefined && { text: { shares: two(v.text.shares), words: two(v.text.words), quoted: list(v.text.quoted, readMatch) } }),
});

function readResult(v: any, names: Set<string>): ClassResult {
  const known = (name: unknown) => (ok(names.has(text(name)), "name"), name as string);
  ok(v.method === "all pairs" || v.method === "fingerprint index", "method");
  const groups = record(v.groups, (g) => list(g, (members) => list(members, known)));
  for (let i = 0; i < 14; i++) ok(groups[(0.3 + 0.05 * i).toFixed(2)], "groups");
  return {
    engineVersion: text(v.engineVersion), analysed: list(v.analysed, known), failed: record(v.failed, text),
    totalPairs: number(v.totalPairs), compared: number(v.compared), method: v.method,
    pairs: list(v.pairs, (p) => {
      ok(typeof p.review === "boolean", "review");
      return { a: known(p.a), b: known(p.b), score: number(p.score), standout: maybe(p.standout, number),
               percentile: number(p.percentile), review: p.review };
    }),
    groups, details: record(v.details, readDetail),
    ...(v.earlier !== undefined && { earlier: readEarlier(v.earlier, names) }),
  };
}

function readEarlier(v: any, names: Set<string>): EarlierResult {
  const copies = list(v.copies, (c) => ({ ...readSubmission(c), was: text(c.was), from: text(c.from), classId: text(c.classId) }));
  const others = new Set(copies.map((c) => c.name));
  ok(others.size === copies.length && copies.every((c) => !names.has(c.name)), "names");
  return {
    classes: list(v.classes, (c) => ({ title: text(c.title), count: number(c.count) })),
    compared: number(v.compared), found: number(v.found), copies, details: record(v.details, readDetail),
    pairs: list(v.pairs, (p) => {
      ok(names.has(text(p.a)) && others.has(text(p.b)), "name");
      return { a: p.a, b: p.b, score: number(p.score), standout: maybe(p.standout, number), percentile: number(p.percentile), review: true };
    }),
  };
}

function readClass(v: any): SavedClass {
  const submissions = list(v.submissions, readSubmission);
  const names = new Set(submissions.map((s) => s.name));
  ok(names.size === submissions.length, "names");
  const opened = new Date().toISOString();
  return {
    id: crypto.randomUUID(), // never replaces a class that is already saved
    title: text(v.title), createdAt: time(v.createdAt), submissions, starter: list(v.starter, readFile),
    result: maybe(v.result, (r) => readResult(r, names)), comparedAt: maybe(v.comparedAt, time), changedAt: opened, backedUpAt: opened,
    ...(v.earlier !== undefined && { earlier: list(v.earlier, text) }),
    ...(v.kind === "text" && { kind: "text" as const }),
  };
}

const STATUSES = ["none", "looked", "followup", "clear"];
function readReview(v: any): Review {
  ok(STATUSES.includes(v.status), "status");
  return { status: v.status, note: text(v.note), updatedAt: time(v.updatedAt) };
}

const yesNo = (v: unknown) => (ok(typeof v === "boolean", "yes or no"), v);
const whole = (v: unknown, from: number, to: number) => {
  ok(Number.isInteger(v) && (v as number) >= from && (v as number) <= to, "whole number");
  return v as number;
};
/** An object whose keys are students of this class. */
const perStudent = (v: unknown, names: Set<string>) => {
  const all = record(v, text);
  ok(Object.keys(all).every((name) => names.has(name)), "name");
  return all;
};

function readSettings(v: any, names: Set<string>): TestSettings {
  ok(v.kind === "program" || v.kind === "function", "kind");
  ok(v.tests.length <= MAX_TESTS, "number of tests");
  const tolerance = maybe(v.tolerance, number);
  ok(tolerance === null || tolerance >= 0, "tolerance");
  return {
    kind: v.kind, tests: list(v.tests, (t) => ({ input: text(t.input), expected: maybe(t.expected, text) })),
    tolerance, numbersOnly: yesNo(v.numbersOnly), seconds: whole(v.seconds, 1, MAX_SECONDS), main: perStudent(v.main, names),
  };
}

const CASES: CaseStatus[] = [
  "ok", "error", "more_input", "timeout", "output_limit", "memory", "missing_module", "missing_function", "not_tried", "unsupported", "not_compiled",
];
const readCase = (v: any): JudgedCase => {
  ok(CASES.includes(v.status), "status");
  return {
    status: v.status, output: text(v.output), detail: text(v.detail), path: maybe(v.path, text),
    line: maybe(v.line, (n) => whole(n, 1, Number.MAX_SAFE_INTEGER)), passed: maybe(v.passed, yesNo), message: text(v.message),
    ...(v.cut === true ? { cut: true as const } : {}),
  };
};

function readTestResults(v: any, names: Set<string>): TestResults {
  const settings = readSettings(v.settings, names);
  const count = settings.tests.length;
  const perTest = <T>(all: T[]) => (ok(all.length === count, "number of tests"), all);
  const known = (name: unknown) => (ok(names.has(text(name)), "name"), name as string);
  const students = list(v.students, (s) => {
    const cases = perTest(list(s.cases, readCase));
    return { name: known(s.name), cases, passed: cases.filter((c) => c.passed).length };
  });
  ok(new Set(students.map((s) => s.name)).size === students.length, "names");
  return {
    ranAt: time(v.ranAt), complete: yesNo(v.complete), settings, students,
    references: perTest(list(v.references, (r) => maybe(r, (r: any) => {
      ok(r.from === "teacher" || r.from === "majority", "reference");
      return { text: text(r.text), from: r.from as "teacher" | "majority" };
    }))),
    notRun: perStudent(v.notRun, names),
    shared: list(v.shared, (m) => {
      ok(m.a !== m.b && m.tests.length, "shared mistake");
      return { a: known(m.a), b: known(m.b), tests: list(m.tests, (i) => whole(i, 0, count - 1)), text: text(m.text) };
    }),
  };
}

const points = (v: unknown) => {
  const n = number(v);
  ok(n >= 0 && n <= MOST_POINTS, "points");
  return n;
};
const readLevel = (v: any): Level => ({ id: text(v.id), name: text(v.name), points: points(v.points) });
function readPart(v: any): Part {
  const part = { id: text(v.id), name: text(v.name), points: points(v.points) };
  if (v.kind === "number") return { ...part, kind: "number" };
  if (v.kind === "tests") return { ...part, kind: "tests", each: maybe(v.each, (e) => list(e, points)) };
  ok(v.kind === "levels" && v.levels.length <= MOST_LEVELS, "part");
  return { ...part, kind: "levels", levels: list(v.levels, readLevel) };
}
const readMark = (v: any): StudentMark => ({
  values: record(v.values, (x) => (typeof x === "string" ? x : points(x))), comment: text(v.comment), updatedAt: time(v.updatedAt),
});
function readMarks(v: any, names: Set<string>): MarkBook {
  const parts = list(v.parts, readPart);
  ok(parts.length <= MOST_PARTS && new Set(parts.map((p) => p.id)).size === parts.length, "parts");
  const marks = record(v.marks, readMark);
  ok(Object.keys(marks).every((name) => names.has(name)), "name");
  return { parts, marks };
}

const readTests = (v: any, names: Set<string>): SavedTests => ({
  settings: readSettings(v.settings, names),
  results: maybe(v.results, (r) => readTestResults(r, names)),
});
