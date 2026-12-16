/**
 * Backup files: gzipped JSON, {format, version, class, reviews}.
 *
 * A file may come from someone else, so nothing in it is trusted: every field is checked and
 * copied, unknown fields are dropped, and no part of it is ever run or given to Python as
 * anything but text.
 */
import { Gunzip, gzipSync, strToU8 } from "fflate";
import type { ClassResult, FileSpan, Lines, PairDetail, SourceFile, Submission } from "../engine/types";
import type { Review, SavedClass } from "./db";

/** The message is safe to show to the teacher. */
export class SaveFileError extends Error {}

const FORMAT = "codedna-class";
const VERSION = 1;
const MAX_BYTES = 300_000_000;

export function toFile(saved: SavedClass, reviews: Record<string, Review>): Uint8Array {
  return gzipSync(strToU8(JSON.stringify({ format: FORMAT, version: VERSION, class: saved, reviews })));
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
    return { class: opened, reviews: record(content.reviews, readReview) };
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
const readDetail = (v: any): PairDetail => ({
  summary: text(v.summary),
  reasons: list(v.reasons, (r) => ({ code: text(r.code), text: text(r.text), a: list(r.a, readLines), b: list(r.b, readLines) })),
  regions: list(v.regions, (r) => ({ a: readRanges(r.a), b: readRanges(r.b), size: number(r.size) })),
  filesA: list(v.filesA, readSpan),
  filesB: list(v.filesB, readSpan),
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
  };
}

const STATUSES = ["none", "looked", "followup", "clear"];
function readReview(v: any): Review {
  ok(STATUSES.includes(v.status), "status");
  return { status: v.status, note: text(v.note), updatedAt: time(v.updatedAt) };
}
