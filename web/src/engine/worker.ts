/**
 * One engine worker: the Python engine (Pyodide) plus the tree-sitter parsers.
 *
 * Messages: {id, op, args} answered by {id, ok: true, value} or {id, ok: false, error}.
 * `op` is "init" or the name of a function in engine/codedna/web.py.
 */
import { Language, Parser } from "web-tree-sitter";
import { languagesIn } from "../intake/languages";

type Request = { id: number; op: string; args: unknown[] };
const post = self as unknown as { postMessage(message: unknown): void };

const VENDOR = new URL(`/vendor/${__VENDOR__}/`, self.location.origin).href;
/** Always there. The parser of any other language is downloaded when a file first needs it. */
const LANGUAGES = ["c", "cpp", "java", "javascript", "python"];

const grammars: Record<string, Language> = {};
let parser: Parser;
let python: any;

/**
 * The syntax tree as flat arrays, which cross into Python far faster than objects.
 * Ten integers per node, in pre-order; engine/codedna/browser_parser.py describes them.
 */
function parseFlat(language: string, source: string) {
  parser.setLanguage(grammars[language]);
  const tree = parser.parse(source);
  if (!tree) throw new Error("The parser gave no tree");
  const names: string[] = [];
  const known = new Map<string, number>();
  const index = (name: string) => {
    let at = known.get(name);
    if (at === undefined) {
      at = names.push(name) - 1;
      known.set(name, at);
    }
    return at;
  };
  const rows: number[] = [];
  const cursor = tree.walk();
  let depth = 0;
  walk: for (;;) {
    const { startPosition: from, endPosition: to, currentFieldName: field } = cursor;
    rows.push(
      index(cursor.nodeType), cursor.startIndex, cursor.endIndex,
      from.row, from.column, to.row, to.column,
      field ? index(field) : -1, cursor.nodeIsNamed ? 1 : 0, depth,
    );
    if (cursor.gotoFirstChild()) {
      depth++;
      continue;
    }
    while (!cursor.gotoNextSibling()) {
      if (!cursor.gotoParent()) break walk;
      depth--;
    }
  }
  const error = tree.rootNode.hasError;
  cursor.delete();
  tree.delete();
  return { names, data: Int32Array.from(rows), error };
}

async function loadGrammar(name: string) {
  try {
    grammars[name] ??= await Language.load(`${VENDOR}tree-sitter-${name}.wasm`);
  } catch (cause) {
    throw new Error("A language could not be downloaded. Check your connection, then try again.", { cause });
  }
}

async function start() {
  (self as any).parseFlat = parseFlat; // called by browser_parser.py
  const loadParsers = (async () => {
    await Parser.init({ locateFile: () => `${VENDOR}web-tree-sitter.wasm` });
    for (const name of LANGUAGES) await loadGrammar(name);
    parser = new Parser();
  })();
  const loadPython = (async () => {
    const { loadPyodide } = await import(/* @vite-ignore */ `${VENDOR}pyodide.mjs`);
    const [runtime, engine] = await Promise.all([
      loadPyodide({ indexURL: VENDOR }),
      fetch(`${VENDOR}engine.zip`).then((r) => {
        if (!r.ok) throw new Error(`The engine could not be downloaded (${r.status})`);
        return r.arrayBuffer();
      }),
    ]);
    runtime.unpackArchive(engine, "zip");
    return runtime.pyimport("codedna.web");
  })();
  [python] = await Promise.all([loadPython, loadParsers]);
}

/** Python text and numbers arrive as they are; bytes arrive as a proxy to copy out. */
function toPlain(value: any) {
  if (typeof value?.toJs !== "function") return value;
  const plain = value.toJs();
  value.destroy();
  return plain;
}

async function answer({ id, op, args }: Request) {
  try {
    for (const arg of args) if (typeof arg === "string") for (const name of languagesIn(arg)) await loadGrammar(name);
    const value = op === "init" ? await start() : toPlain(python[op](...args));
    post.postMessage({ id, ok: true, value });
  } catch (error) {
    post.postMessage({ id, ok: false, error: String(error).trim().split("\n").at(-1) });
  }
}

let last = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Request>) => void (last = last.then(() => answer(data))); // in the order asked
