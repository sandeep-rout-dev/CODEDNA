/** Turn what the teacher drops (zips, folders, files) into paths and text. */
import { Inflate } from "fflate";
import type { SourceFile } from "../engine/types";
import { isSource, isZip } from "./languages";

/** The message is safe to show to the teacher. */
export class IntakeError extends Error {}

/** `unreadable` marks a source file that is not text. Other file types have no text. */
export type ReadFile = SourceFile & { unreadable?: true };

type Limits = { bytes: number; files: number };
const LIMITS: Limits = { bytes: 200_000_000, files: 20_000 };
const SKIPPED = new Set(["node_modules", "__MACOSX", "__pycache__", "build", "dist", "target",
                         "bin", "obj", "venv"]);

export async function readUpload(files: File[], limits = LIMITS): Promise<ReadFile[]> {
  const found: ReadFile[] = [];
  let bytes = 0;
  let count = 0;
  const spend = (more: number) => {
    bytes += more;
    if (bytes > limits.bytes)
      throw new IntakeError(`This is larger than ${Math.round(limits.bytes / 1e6)} MB once unpacked. ` +
                            "Remove videos, data and build folders, or split the class.");
  };
  const keep = (path: string, read: () => Uint8Array) => {
    if (++count > limits.files)
      throw new IntakeError(`This has more than ${limits.files.toLocaleString("en")} files. ` +
                            "Remove folders such as installed libraries, or split the class.");
    if (!isSource(path)) return void found.push({ path, text: "" });
    const text = decode(read());
    found.push(text === null ? { path, text: "", unreadable: true } : { path, text });
  };

  const unpack = (data: Uint8Array, label: string, folder: string, depth: number) => {
    for (const entry of zipEntries(data, label)) {
      const path = cleanPath(folder + entry.path);
      if (!path) continue;
      if (isZip(path) && depth === 0) {
        const before = found.length;
        try {
          unpack(entry.read(spend), path, `${path.slice(0, -4)}/`, 1);
          continue;
        } catch (error) {
          if (!(error instanceof DamagedZip)) throw error;
          found.length = before; // one student's bad zip must not stop the class
        }
      }
      keep(path, () => entry.read(spend));
    }
  };

  for (const file of files) {
    const path = cleanPath(file.webkitRelativePath || file.name);
    if (!path) continue;
    if (isZip(path)) {
      spend(0);
      const data = new Uint8Array(await file.arrayBuffer());
      const alone = files.length === 1;
      unpack(data, file.name, alone ? "" : `${path.slice(0, -4)}/`, alone ? 0 : 1);
    } else {
      spend(isSource(path) ? file.size : 0);
      const data = isSource(path) ? new Uint8Array(await file.arrayBuffer()) : new Uint8Array();
      keep(path, () => data);
    }
  }
  return found;
}

/** A tidy relative path, or null for system files, build output and folders. */
function cleanPath(path: string): string | null {
  const parts = path.replaceAll("\\", "/").split("/");
  if (parts.at(-1) === "") return null;
  const kept = parts.filter((p) => p !== "" && p !== "." && p !== "..");
  if (kept.some((p) => p.startsWith(".") || SKIPPED.has(p))) return null;
  return kept.join("/") || null;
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

class DamagedZip extends IntakeError {}

type Entry = { path: string; read(spend: (bytes: number) => void): Uint8Array };

/**
 * The files in a zip, from its central directory (the list at the end of the file).
 * Sizes stated in the zip are not trusted: `read` counts bytes as they unpack.
 */
function zipEntries(data: Uint8Array, label: string): Entry[] {
  const damaged = () => new DamagedZip(`${label} is damaged or is not a zip file.`);
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = data.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw damaged();
  const entries: Entry[] = [];
  try {
    const count = view.getUint16(end + 10, true);
    let at = view.getUint32(end + 16, true);
    if (count === 0xffff || at === 0xffffffff)
      throw new DamagedZip(`${label} is too large to open here. Split the class into smaller zips.`);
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
        throw new DamagedZip(`${label} is password-protected. Unpack it first, then add the folder.`);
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
