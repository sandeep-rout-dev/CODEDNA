/**
 * The text of a Word or PDF file, read here in the browser. The files are not trusted: nothing in
 * them is run and no address in them is opened. What comes out is plain text, a line for each
 * paragraph; a quoted paragraph begins with "> ".
 */
import { BadZip, decode, zipEntries } from "./read";

const ENDINGS: Record<string, string> = { docx: "Word", pdf: "PDF", txt: "Text", md: "Text" };
/** Documents that can't be read here. */
const OTHERS: Record<string, string> = {
  doc: "is an old Word file. Save it as .docx or PDF", odt: "is an OpenDocument file. Save it as .docx or PDF",
  rtf: "is an RTF file. Save it as .docx or PDF", pages: "is a Pages file. Export it as Word or PDF",
};
const MAX_BYTES = 50_000_000;
const MAX_PAGES = 500;

const ending = (path: string) => /[^/]\.([^./]+)$/.exec(path)?.[1].toLowerCase() ?? "";
/** "Word", "PDF" or "Text"; undefined for a file that holds no readable text. */
export const documentKind = (path: string): string | undefined => (Object.hasOwn(ENDINGS, ending(path)) ? ENDINGS[ending(path)] : undefined);
export const isDocument = (path: string) => documentKind(path) !== undefined;
/** Also those that can only be named, with why they are not read. */
export const looksLikeDocument = (path: string) => isDocument(path) || Object.hasOwn(OTHERS, ending(path));
export const DOCUMENTS = Object.keys(ENDINGS).map((e) => `.${e}`).join();

/** `problem` completes a sentence that starts with the file's name, such as "is damaged". */
export type Read = { text: string } | { problem: string };

export async function readDocument(path: string, bytes: Uint8Array): Promise<Read> {
  const kind = ending(path);
  if (Object.hasOwn(OTHERS, kind)) return { problem: OTHERS[kind] };
  if (bytes.length > MAX_BYTES) return { problem: `is larger than ${MAX_BYTES / 1e6} MB` };
  const read = kind === "docx" ? readWord(bytes) : kind === "pdf" ? await readPdf(bytes) : readText(bytes);
  if ("text" in read && !/[\p{L}\p{N}]/u.test(read.text))
    return { problem: kind === "pdf" ? "has no text in it: it may be a scan or a picture" : "has no text in it" };
  return read;
}

function readText(bytes: Uint8Array): Read {
  const text = decode(bytes);
  return text === null ? { problem: "is not text" } : { text: text.replace(/^\uFEFF/, "") };
}

// ---- Word -------------------------------------------------------------------------

function readWord(bytes: Uint8Array): Read {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return { problem: "is password-protected, or an old Word file" };
  let left = MAX_BYTES;
  const spend = (more: number) => {
    if ((left -= more) < 0) throw new BadZip("", "is too large to open here");
  };
  try {
    const entries = new Map(zipEntries(bytes, "").map((e) => [e.path, e]));
    const part = (name: string) => {
      const entry = entries.get(`word/${name}.xml`);
      return entry ? paragraphs(new TextDecoder().decode(entry.read(spend))) : [];
    };
    if (!entries.has("word/document.xml")) return { problem: "is damaged or is not a Word file" };
    return { text: [...part("document"), ...part("footnotes"), ...part("endnotes")].join("\n") };
  } catch (error) {
    if (error instanceof BadZip) return { problem: error.problem };
    throw error;
  }
}

const damaged = () => new BadZip("", "is damaged");

function paragraphs(xml: string): string[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw damaged(); // Word never writes one; it could make the text grow without end
  const page = new DOMParser().parseFromString(xml, "application/xml");
  if (page.getElementsByTagName("parsererror").length) throw damaged();
  const out: string[] = [];
  let line = "";
  let quoted = false;
  const end = () => {
    for (const piece of line.split("\n")) if (piece.trim()) out.push((quoted ? "> " : "") + piece.trim());
    line = "";
  };
  // Without recursion: a hostile file can be nested very deeply.
  const stack: (Element | (() => void))[] = [page.documentElement];
  while (stack.length) {
    const next = stack.pop()!;
    if (typeof next === "function") {
      next();
      continue;
    }
    switch (next.localName) {
      case "del": case "moveFrom": case "Fallback": case "instrText": case "delText": case "rPr": case "sectPr":
        continue; // taken out by the writer, a second copy for old programs, or not text
      case "t": line += next.textContent; continue;
      case "tab": line += " "; continue;
      case "br": case "cr": line += "\n"; continue;
      case "noBreakHyphen": line += "-"; continue;
      case "pStyle": quoted = /quote/i.test(attribute(next, "val")); continue;
      case "footnote": case "endnote":
        if (attribute(next, "type")) continue; // the line above the notes
        break;
      case "p": {
        const [before, was] = [line, quoted];
        line = "";
        quoted = false;
        stack.push(() => { // a text box is a paragraph inside a paragraph
          end();
          [line, quoted] = [before, was];
        });
      }
    }
    for (let child = next.lastElementChild; child; child = child.previousElementSibling) stack.push(child);
  }
  return out;
}

const attribute = (element: Element, name: string) => [...element.attributes].find((a) => a.localName === name)?.value ?? "";

// ---- PDF --------------------------------------------------------------------------

/** One line of a page: its text, where its left and right ends are, its height on the page and the size of its letters. */
export type Line = { text: string; left: number; right: number; y: number; size: number };

let reader: Promise<typeof import("pdfjs-dist/legacy/build/pdf.min.mjs")> | undefined;
/** Mozilla's reader, downloaded when the first PDF is added. */
function pdfReader() {
  reader ??= Promise.all([import("pdfjs-dist/legacy/build/pdf.min.mjs"), import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")]).then(([pdf, worker]) => {
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    return pdf;
  });
  reader.catch(() => (reader = undefined)); // so that trying again can work
  return reader;
}

async function readPdf(bytes: Uint8Array): Promise<Read> {
  const pdf = await pdfReader();
  const task = pdf.getDocument({ data: bytes.slice(), disableFontFace: true, verbosity: 0 });
  try {
    const file = await task.promise;
    if (file.numPages > MAX_PAGES) return { problem: `has more than ${MAX_PAGES} pages` };
    const pages: Line[][] = [];
    for (let n = 1; n <= file.numPages; n++) {
      const page = await file.getPage(n);
      pages.push(linesOf((await page.getTextContent()).items as Item[]));
      page.cleanup();
    }
    return { text: joinPages(pages) };
  } catch (error) {
    const name = (error as Error)?.name;
    if (name === "PasswordException") return { problem: "is password-protected" };
    if (name === "InvalidPDFException" || name === "FormatError" || name === "UnknownErrorException") return { problem: "is damaged or is not a PDF" };
    throw error;
  } finally {
    await task.destroy();
  }
}

type Item = { str: string; hasEOL: boolean; transform: number[]; width: number; height: number };

function linesOf(items: Item[]): Line[] {
  const lines: Line[] = [];
  let now: Line | null = null;
  for (const { str, hasEOL, transform, width, height } of items) {
    const [left, y] = [transform[4], transform[5]];
    if (now && str && Math.abs(y - now.y) > Math.max(now.size, height) * 0.8) now = null; // another line, though it wasn't said
    if (str.trim() || now) {
      if (!now) lines.push((now = { text: "", left, right: left, y, size: height }));
      now.text += str;
      if (str.trim()) {
        now.right = Math.max(now.right, left + width);
        now.size = Math.max(now.size, height);
      }
    }
    if (hasEOL) now = null;
  }
  return lines.filter((l) => l.text.trim());
}

/** Lines to paragraphs: without what stands at the head or foot of every page, and with cut words whole again. */
export function joinPages(pages: Line[][]): string {
  const plain = (l: Line) => l.text.replace(/\d+/g, "#").trim();
  const often = new Map<string, number>();
  const edges = (page: Line[]) => new Set([...page.slice(0, 2), ...page.slice(-2)]);
  for (const page of pages) for (const text of new Set([...edges(page)].map(plain))) often.set(text, (often.get(text) ?? 0) + 1);
  const repeated = (l: Line) => pages.length >= 3 && often.get(plain(l))! > pages.length / 2;

  const out: string[] = [];
  let before: Line | null = null;
  for (const page of pages) {
    const edge = edges(page);
    const kept = page.filter((l) => !(edge.has(l) && repeated(l)));
    const width = Math.max(0, ...kept.map((l) => l.right)) - Math.min(Infinity, ...kept.map((l) => l.left));
    for (const line of kept) {
      const text = line.text.replace(/\s+/g, " ").trim();
      const last = out.at(-1);
      // A page can end in the middle of a paragraph, and the next one starts at the top again.
      const gap = before && before.y > line.y ? before.y - line.y : 0;
      const ended = !before || last === undefined || gap > Math.max(before.size, line.size) * 1.9 || Math.abs(before.size - line.size) > 1.5
        || (/[.!?:"”’)]$/.test(last) && before.right < before.left + width * 0.8);
      if (ended) out.push(text);
      else if (/\p{Ll}[-\u00AD]$/u.test(last!) && /^\p{Ll}/u.test(text)) out[out.length - 1] = last!.slice(0, -1) + text;
      else out[out.length - 1] = `${last} ${text}`;
      before = line;
    }
  }
  return out.join("\n");
}
