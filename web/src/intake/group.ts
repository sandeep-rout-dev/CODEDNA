/** Decide which files belong to which submission; the teacher can correct the result. */
import type { SourceFile } from "../engine/types";
import { isSource, languageOf } from "./languages";
import type { ReadFile } from "./read";

export type Draft = { name: string; files: SourceFile[]; languages: string[]; problem: string | null };

/** Each folder is one submission and so is each loose file, inside any folder that wraps
 *  everything. */
export function groupFiles(files: ReadFile[]): Draft[] {
  let level = files.map((file) => ({ file, parts: file.path.split("/") }));
  while (level.length && level.every((f) => f.parts.length > 1 && f.parts[0] === level[0].parts[0]))
    level = level.map(({ file, parts }) => ({ file, parts: parts.slice(1) }));

  const groups = new Map<string, ReadFile[]>();
  for (const { file, parts } of level) {
    const path = parts.length > 1 ? parts.slice(1).join("/") : parts[0];
    const group = groups.get(parts[0]) ?? [];
    groups.set(parts[0], group);
    group.push({ ...file, path: freePath(path, group) });
  }
  return [...groups]
    .map(([name, group]) => draft(name, group))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function draft(name: string, group: ReadFile[]): Draft {
  const source = group.filter((f) => isSource(f.path));
  const files = source.filter((f) => !f.unreadable).map(({ path, text }) => ({ path, text }));
  let problem = null;
  if (!source.length) problem = "No supported source files";
  else if (!files.length) problem = "The files could not be read as text";
  return { name, files, languages: [...new Set(files.map((f) => languageOf(f.path)))], problem };
}

function freePath(path: string, group: SourceFile[]) {
  const taken = (p: string) => group.some((f) => f.path === p);
  let free = path;
  for (let n = 2; taken(free); n++) free = path.replace(/(\.[^./]+)?$/, ` (${n})$1`);
  return free;
}

/** What is wrong with the names, by row. Two submissions must never be merged by name. */
export function nameProblems(drafts: Pick<Draft, "name">[]): Record<number, string> {
  const key = (d: { name: string }) => d.name.trim().toLowerCase();
  const seen = new Map<string, number>();
  for (const d of drafts) seen.set(key(d), (seen.get(key(d)) ?? 0) + 1);
  const problems: Record<number, string> = {};
  drafts.forEach((d, i) => {
    if (!key(d)) problems[i] = "Needs a name";
    else if (seen.get(key(d))! > 1) problems[i] = "Another submission has this name";
  });
  return problems;
}
