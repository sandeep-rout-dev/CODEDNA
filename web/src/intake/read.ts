/** Turn what the teacher drops (zips, folders, files) into paths and text. */
import { Inflate } from "fflate";
import type { SourceFile } from "../engine/types";
import { looksLikeDocument, readDocument } from "./documents";
import { isSource, isZip } from "./languages";

/** The message is safe to show to the teacher. */
export class IntakeError extends Error {}

/** `problem` says why a source file or zip was not read, such as "is damaged". A path that ends
 *  in "/" is a folder with nothing to read in it. Other file types have no text. */
export type ReadFile = SourceFile & { problem?: string };

type Limits = { bytes: number; files: number };
const LIMITS: Limits = { bytes: 200_000_000, files: 20_000 };

/** Never a student's work, and hidden files are not either. */
const ALWAYS_LEFT_OUT = new Set(["node_modules", "__MACOSX", "__pycache__", "venv"]);
/** Build output, unless it is the name of a whole submission: "Bin" is also a person. */
const BUILD = new Set(["build", "dist", "target", "bin", "obj"]);

type Item = { parts: string[]; folder: boolean; read(): Uint8Array | Promise<Uint8Array>; problem?: string };

/** What a class handed in: programs, or essays and reports. */
export type Kind = "code" | "text";

/** Read everything. `starter` code has no students, so every build folder is left out. */
export async function readUpload(files: File[], options: { limits?: Limits; starter?: boolean; kind?: Kind } = {}): Promise<ReadFile[]> {
  return (await readClass(files, { kind: "code", ...options })).files;
}

/** The same, for a class whose kind isn't known: documents without a single program are essays. */
export async function readClass(files: File[], { limits = LIMITS, starter = false, kind }: { limits?: Limits; starter?: boolean; kind?: Kind } = {}): Promise<{ kind: Kind; files: ReadFile[] }> {
  let bytes = 0;
  const spend = (more: number) => {
    bytes += more;
    if (bytes > limits.bytes)
      throw new IntakeError(`This is larger than ${Math.round(limits.bytes / 1e6)} MB once unpacked. ` +
                            "Remove videos, data and build folders, or split the class.");
  };
  const tooMany = () => new IntakeError(`This has more than ${limits.files.toLocaleString("en")} files. ` +
                                        "Remove folders such as installed libraries, or split the class.");

  let items: Item[] = [];
  const add = (path: string, read: Item["read"]) => {
    const parts = path.replaceAll("\\", "/").split("/");
    const folder = parts.at(-1) === "";
    const kept = parts.filter((p) => p !== "" && p !== "." && p !== "..");
    if (kept.length) items.push({ parts: kept, folder, read });
    if (items.length > limits.files * 10) throw tooMany(); // lists of left-out files also take memory
  };
  const unpack = (data: Uint8Array, label: string, into: string) => {
    for (const entry of zipEntries(data, label)) add(into + entry.path, () => entry.read(spend));
  };

  const [only] = files;
  if (files.length === 1 && isZip(only.name)) {
    unpack(new Uint8Array(await only.arrayBuffer()), only.name, "");
  } else {
    const loose = new Set<string>();
    for (const file of files) {
      const path = file.webkitRelativePath || freeName(file.name, loose);
      loose.add(path);
      add(path, async () => {
        if (!isZip(path)) spend(file.size);
        return new Uint8Array(await file.arrayBuffer());
      });
    }
  }

  // Each zip becomes a folder. Zips inside those stay closed.
  const level = () => (starter ? -1 : wrapperDepth(items));
  const open = new Set(sift(items, level()).kept.filter((i) => isZip(i.parts.at(-1)!)));
  if (open.size) {
    const folders = new Set(items.flatMap((i) => i.parts.slice(0, i.folder ? undefined : -1)
      .map((_, n) => i.parts.slice(0, n + 1).join("/"))));
    const before = items;
    items = [];
    for (const item of before) {
      if (!open.has(item)) {
        items.push(item);
        continue;
      }
      const path = item.parts.join("/");
      const folder = freeName(path.slice(0, -4), folders);
      folders.add(folder);
      const start = items.length;
      try {
        const data = await item.read();
        add(`${folder}/`, () => new Uint8Array()); // so that an empty zip is still listed
        unpack(data, path, `${folder}/`);
      } catch (error) {
        if (!(error instanceof BadZip)) throw error;
        items.length = start; // one student's bad zip must not stop the class
        items.push({ ...item, problem: error.problem });
      }
    }
  }

  const { kept, folders } = sift(items, level());
  if (kept.length > limits.files) throw tooMany();
  const paths = kept.map((i) => i.parts.join("/"));
  const is = kind ?? (!paths.some(isSource) && paths.some(looksLikeDocument) ? "text" : "code");
  const found: ReadFile[] = [];
  for (const { parts, read, problem } of kept) {
    const path = parts.join("/");
    if (problem) found.push({ path, text: "", problem });
    else if (isZip(path)) found.push({ path, text: "", problem: "is a zip inside another zip" });
    else if (is === "text" ? !looksLikeDocument(path) : !isSource(path)) found.push({ path, text: "" });
    else if (is === "text") {
      try {
        const got = await readDocument(path, await read());
        found.push("text" in got ? { path, text: got.text } : { path, text: "", problem: got.problem });
      } catch (error) {
        if (!(error instanceof BadZip)) throw error;
        found.push({ path, text: "", problem: error.problem });
      }
    }
    else {
      try {
        const text = decode(await read());
        found.push(text === null ? { path, text: "", problem: "is not text" } : { path, text });
      } catch (error) {
        if (!(error instanceof BadZip)) throw error;
        found.push({ path, text: "", problem: error.problem });
      }
    }
  }
  for (const [path, problem] of folders) found.push({ path: `${path}/`, text: "", problem });
  return { kind: is, files: found };
}

/** Where a path is left out: the position of the hidden or build folder, or -1. */
function leftOutAt({ parts, folder }: Item, level: number): number {
  return parts.findIndex((p, i) => p.startsWith(".") || ALWAYS_LEFT_OUT.has(p) ||
                                   (i > level && BUILD.has(p) && (folder || i < parts.length - 1)));
}

/** The files to keep, and each folder that has nothing to keep in it, with why. */
function sift(items: Item[], level: number) {
  const kept: Item[] = [];
  const folders = new Map<string, string>();
  const filled = new Set<string>();
  const fill = (parts: string[]) => {
    for (let path = parts.join("/"); path && !filled.has(path); path = path.slice(0, Math.max(0, path.lastIndexOf("/"))))
      filled.add(path);
  };
  for (const item of items) {
    const at = leftOutAt(item, level);
    if (at < 0 && !item.folder) {
      kept.push(item);
      fill(item.parts.slice(0, -1));
    } else if (at !== 0) {
      const parts = at < 0 ? item.parts : item.parts.slice(0, at);
      const path = parts.join("/");
      if (at > 0 || !folders.has(path)) folders.set(path, at > 0 ? "left out" : "empty");
      fill(parts.slice(0, -1));
    }
  }
  for (const path of filled) folders.delete(path);
  return { kept, folders };
}

/** How many folders wrap everything. The next name on each path is the submission's. */
function wrapperDepth(items: Item[]): number {
  const { kept, folders } = sift(items, Infinity);
  const all = [...kept.map((i) => i.parts.slice(0, -1)), ...[...folders.keys()].map((f) => f.split("/"))];
  if (!all.length) return 0;
  let depth = 0;
  while (all.every((parts) => depth < parts.length && parts[depth] === all[0][depth])) depth++;
  return depth;
}

/** The path, or the first of "name (2).c", "name (3).c", ... that is not taken. */
export function freeName(path: string, taken: { has(path: string): boolean }) {
  let free = path;
  for (let n = 2; taken.has(free); n++) free = path.replace(/(\.[^./]+)?$/, ` (${n})$1`);
  return free;
}

/** The file's text, or null if it is not text. */
export function decode(bytes: Uint8Array): string | null {
  const [a, b] = bytes;
  if (a === 0xff && b === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (a === 0xfe && b === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (bytes.includes(0)) return null;
  return asUtf8(bytes) ?? new TextDecoder("windows-1252").decode(bytes);
}

function asUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

export class BadZip extends IntakeError {
  constructor(label: string, readonly problem: string, advice = "") {
    super(`${label} ${problem}${advice}.`);
  }
}

type Entry = { path: string; read(spend: (bytes: number) => void): Uint8Array };

/**
 * The files in a zip, from its central directory (the list at the end of the file).
 * Sizes stated in the zip are not trusted: `read` counts bytes as they unpack.
 */
export function zipEntries(data: Uint8Array, label: string): Entry[] {
  const damaged = () => new BadZip(label, "is damaged", " or is not a zip file");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = data.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw damaged();
  const entries: Entry[] = [];
  try {
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if (count === 0xffff || at === 0xffffffff)
      throw new BadZip(label, "is too large to open here", ". Split the class into smaller zips");
    for (let i = 0; i < count; i++) {
      if (view.getUint32(at, true) !== 0x02014b50) throw damaged();
      const flags = view.getUint16(at + 8, true);
      const method = view.getUint16(at + 10, true);
      const packed = view.getUint32(at + 20, true);
      const [nameSize, extra, comment] = [28, 30, 32].map((o) => view.getUint16(at + o, true));
      const header = view.getUint32(at + 42, true);
      const name = data.subarray(at + 46, at + 46 + nameSize);
      at += 46 + nameSize + extra + comment;
      if (flags & 1)
        throw new BadZip(label, "is password-protected", ". Unpack it first, then add the folder");
      const read = (spend: (bytes: number) => void) => {
        try {
          if (view.getUint32(header, true) !== 0x04034b50) throw damaged();
          const start = header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true);
          const body = data.subarray(start, start + packed);
          if (body.length !== packed) throw damaged();
          if (method === 8) return inflate(body, spend);
          if (method !== 0) throw damaged();
          spend(body.length);
          return body;
        } catch (error) {
          throw error instanceof IntakeError ? error : damaged();
        }
      };
      entries.push({ path: asUtf8(name) ?? new TextDecoder("windows-1252").decode(name), read });
    }
  } catch (error) {
    throw error instanceof IntakeError ? error : damaged();
  }
  return entries;
}

const CHUNK = 65_536;

function inflate(packed: Uint8Array, spend: (bytes: number) => void): Uint8Array {
  const parts: Uint8Array[] = [];
  let finished = false;
  const stream = new Inflate((part, final) => {
    spend(part.length);
    parts.push(part);
    finished = final;
  });
  for (let at = 0; at < packed.length && !finished; at += CHUNK)
    stream.push(packed.subarray(at, at + CHUNK), at + CHUNK >= packed.length);
  const whole = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
