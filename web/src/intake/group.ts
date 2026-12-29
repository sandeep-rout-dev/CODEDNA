/** Decide which files belong to which submission; the teacher can correct the result. */
import type { SourceFile } from "../engine/types";
import { documentKind, isDocument } from "./documents";
import { isSource, languageOf } from "./languages";
import { ownersOf } from "./owners";
import { freeName, type Kind, type ReadFile } from "./read";

/** `problem` means there is nothing to compare; `note` that something is missing. */
export type Draft = {
  name: string; /** The student's number in Moodle or Canvas. */ ref?: string; files: SourceFile[]; languages: string[]; problem: string | null; note: string | null;
};

/** Each folder is one submission and so is each loose file, inside any folder that wraps
 *  everything. */
export function groupFiles(files: ReadFile[], kind: Kind = "code"): Draft[] {
  let level = files.map((file) => ({ file, parts: file.path.split("/") }));
  while (level.length && level.every((f) => f.parts.length > 1 && f.parts[0] === level[0].parts[0]))
    level = level.map(({ file, parts }) => ({ file, parts: parts.slice(1) }));

  const owners = ownersOf(level.map((f) => f.parts.join("/")));
  const refs = new Map<string, string>();
  const groups = new Map<string, ReadFile[]>();
  for (const [i, { file, parts }] of level.entries()) {
    const owner = owners?.[i];
    const path = owner ? owner.path : parts.length > 1 ? parts.slice(1).join("/") : parts[0];
    const name = owner?.name ?? parts[0];
    if (owner) refs.set(name, owner.ref);
    const group = groups.get(name) ?? [];
    groups.set(name, group);
    group.push({ ...file, path: freeName(path, { has: (p) => group.some((f) => f.path === p) }) });
  }
  return [...groups]
    .map(([name, group]) => ({ ...draft(name, group, kind), ...(refs.has(name) && { ref: refs.get(name) }) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

function draft(name: string, group: ReadFile[], kind: Kind): Draft {
  const readable = kind === "text" ? isDocument : isSource;
  const files = group.filter((f) => readable(f.path) && !f.problem).map(({ path, text }) => ({ path, text }));
  const isFolder = (f: ReadFile) => f.path === "" || f.path.endsWith("/");
  const unread = group.filter((f) => f.problem && !isFolder(f));
  const which = unread.slice(0, 3).map((f) => `${f.path} ${f.problem}`).join(", ") + (unread.length > 3 ? ", and more" : "");
  const count = `${unread.length === 1 ? "1 file" : `${unread.length} files`} could not be read: ${which}`;
  let problem = null;
  if (!files.length) {
    if (unread.length) problem = unread.length === 1 ? which : count;
    else if (!group.every(isFolder)) problem = kind === "text" ? "No Word, PDF or text files" : "No supported source files";
    else problem = group.some((f) => f.problem === "left out") ? "Only build or hidden files" : "The folder is empty";
  }
  const note = files.length && unread.length ? count : null;
  return { name, files, languages: [...new Set(files.map((f) => (kind === "text" ? documentKind(f.path)! : languageOf(f.path))))], problem, note };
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
