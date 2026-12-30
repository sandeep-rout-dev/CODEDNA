/**
 * Which lines of a program are worth looking for on GitHub, and the search for them. This only chooses:
 * nothing is sent from here. A line is unusual if few others in the class have it and it says much.
 */
import type { SourceFile, Submission } from "../engine/types";
import { languageOf } from "../intake/languages";

export type Line = { text: string; path: string; at: number; /** Why it may hold something private. */ warning: string | null };

export const MOST = 3;
/** GitHub's limit for the whole search. */
export const LONGEST = 1000;
const SHORTEST = 15;

const squeeze = (text: string) => text.replace(/\s+/g, " ").trim();

/** The line without a comment at its end, or "" if it is a comment. Quotation marks are respected. */
export function withoutComment(line: string, path: string): string {
  const language = languageOf(path);
  const marks = language === "Python" ? ["#"] : language === "PHP" ? ["//", "#", "/*"] : ["//", "/*"];
  if (/^\s*(\*|"""|''')/.test(line) && language !== "C" && language !== "C++" || /^\s*\*(\s|\/|$)/.test(line)) return "";
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    if (quote) {
      if (line[i] === "\\") i++;
      else if (line[i] === quote) quote = "";
    } else if (/["'`]/.test(line[i])) quote = line[i];
    else if (marks.some((m) => line.startsWith(m, i))) return line.slice(0, i).trim();
  }
  return line.trim();
}

const EVERYWHERE = new Set(("if else elif for while do return break continue switch case default try catch except finally raise throw new def class " +
  "function func fun var let const val int float double long char bool boolean string str void public private protected static final " +
  "import from include using namespace package in is and or not None null nil true false True False self this print println printf scanf cout cin endl std " +
  "main args argv input Scanner System out in console log range len len append push size length list List ArrayList i j k n x y a b").split(" "));
const BOILERPLATE = /^(import|from|#include|using|package|namespace|<\?php|public class|public static void main|if __name__)\b|^(int|void) main\s*\(/;

const words = (text: string) => text.match(/[\p{L}_][\p{L}\p{M}\p{N}_]*/gu) ?? [];
/** How much a line says that other programs don't: its own words, and its numbers and signs. */
const weight = (text: string) =>
  [...new Set(words(text))].filter((w) => !EVERYWHERE.has(w)).reduce((sum, w) => sum + Math.min(w.length, 12), 0) +
  Math.min((text.match(/[-+*/%<>=&|^[\]]|\d+/g) ?? []).length, 10);

const GENERIC = new Set(["program", "student", "students", "submission", "essay", "file", "files", "code", "main", "group", "team", "class", "test", "solution", "python", "java"]);
const partsOf = (text: string) => text.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];

/** Says if a line may name somebody. It can miss a name, so the window always shows the whole line. */
export function privacyCheck(own: string, everyone: string[]) {
  // A name in Hindi or Odia letters can be very short; in Latin letters so short a piece is mostly chance.
  const nameParts = (name: string, least: number) => partsOf(name).filter((p) => p.length >= (/^[a-z]+$/.test(p) ? least : 2) && !GENERIC.has(p));
  const mine = new Set(nameParts(own, 3));
  const others = new Set(everyone.flatMap((n) => nameParts(n, 4)));
  return (line: string): string | null => {
    const here = partsOf(line);
    const holds = (names: Set<string>) => [...names].some((n) => here.some((p) => p === n || (n.length >= 5 && p.includes(n))));
    if (holds(mine)) return "May hold the student's name";
    if (holds(others)) return "May hold another student's name";
    if (/[\w.+-]+@[\w-]+\.\w/.test(line)) return "Holds an email address";
    if (/\d{6,}/.test(line)) return "Holds a long number, such as a roll number";
    return null;
  };
}

/** Every line that could be looked for, once each, and the most unusual ones first in `suggested`. */
export function linesOf(student: Submission, everyone: Submission[], starter: SourceFile[]): { suggested: Line[]; all: Line[] } {
  const setOf = (files: SourceFile[]) => new Set(files.flatMap((f) => f.text.split("\n").map((l) => squeeze(withoutComment(l, f.path)))));
  const given = setOf(starter);
  const others = everyone.filter((s) => s.name !== student.name).map((s) => setOf(s.files));
  const check = privacyCheck(student.name, everyone.map((s) => s.name));
  const seen = new Set<string>();
  const all: Line[] = [];
  for (const { path, text } of student.files) for (const [i, raw] of text.split("\n").entries()) {
    const line = withoutComment(raw, path);
    const key = squeeze(line);
    if (key.length < SHORTEST || line.length > LONGEST / MOST - 20 || given.has(key) || seen.has(key)) continue;
    seen.add(key);
    all.push({ text: line, path, at: i + 1, warning: check(line) });
  }
  // One other student may well have it too: that is often why the teacher is looking.
  const few = Math.max(2, Math.floor(everyone.length / 10));
  const suggested = all.filter((l) => !BOILERPLATE.test(l.text) && weight(l.text) >= 12 && others.filter((o) => o.has(squeeze(l.text))).length <= few)
    .map((l) => ({ l, w: weight(l.text) })).sort((x, y) => y.w - x.w).slice(0, 4).map(({ l }) => l);
  return { suggested, all };
}

/** Exact lines, all in one file. */
export const searchFor = (lines: string[]) => lines.map((l) => `"${l.replace(/[\\"]/g, "\\$&")}"`).join(" ");
export const addressOf = (search: string) => `https://github.com/search?${new URLSearchParams({ type: "code", q: search })}`;
