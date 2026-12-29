/**
 * One engine worker: the Python engine (Pyodide) plus the tree-sitter parsers.
 *
 * Messages: {id, op, args} answered by {id, ok: true, value} or {id, ok: false, error}.
 * While it loads, it says {progress: true} whenever something has arrived.
 * `op` is "init", with whether to be careful, or the name of a function in engine/codedna/web.py.
 */
import { Language, Parser } from "web-tree-sitter";
import { languagesIn } from "../intake/languages";
import { download } from "./download";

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

let told = 0;
function onProgress() {
  if (Date.now() - told < 1000) return;
  told = Date.now();
  post.postMessage({ progress: true });
}
try { // each file that has arrived whole
  new PerformanceObserver(onProgress).observe({ type: "resource" });
} catch {
  // an older browser: then only the careful start says how it goes
}

async function loadGrammar(name: string) {
  try {
    const file = `tree-sitter-${name}.wasm`;
    if (grammars[name]) return;
    // Those that come later are not watched by the page, so they are always downloaded with care.
    grammars[name] = LANGUAGES.includes(name)
      ? await Language.load(`${VENDOR}${file}`).catch(async () => Language.load(await download(file, { onProgress })))
      : await Language.load(await download(file));
  } catch (cause) {
    throw new Error("A language could not be downloaded. Check your connection, then try again.", { cause });
  }
}

/** What the engine needs to start. The first two are loaded as modules, so for them only the browser's own copy is renewed. */
const NEEDED = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json", "engine.zip",
                "web-tree-sitter.wasm", ...LANGUAGES.map((name) => `tree-sitter-${name}.wasm`)];

/**
 * For the second try, after the engine didn't load: fetch everything first, checked and if need
 * be again, and start from that. The first try doesn't, because browsers start sooner from files
 * they can read while these arrive. Returns how to go back to normal.
 */
async function fetchFirst() {
  const files = new Map(await Promise.all(NEEDED.map(async (name) => [`${VENDOR}${name}`, await download(name, { onProgress })] as const)));
  const normal = self.fetch;
  self.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input, self.location.href).href;
    const bytes = files.get(url);
    const type = url.endsWith(".wasm") ? "application/wasm" : "application/octet-stream";
    if (!bytes) return normal(input, options);
    return Object.defineProperty(new Response(bytes as BodyInit, { headers: { "Content-Type": type } }), "url", { value: url });
  };
  return () => void (self.fetch = normal);
}

/** Pyodide only logs it when its program can't be read, and then waits for ever. This notices. */
function unreadable(): Promise<never> {
  return new Promise((_, reject) => {
    const normal = WebAssembly.instantiateStreaming;
    WebAssembly.instantiateStreaming = async (source, imports) => {
      const response = await source;
      const made = normal.call(WebAssembly, response, imports);
      if (response.url.endsWith("/pyodide.asm.wasm")) {
        WebAssembly.instantiateStreaming = normal;
        made.catch(reject);
      }
      return made;
    };
  });
}

async function start(careful: boolean) {
  const done = careful ? await fetchFirst() : () => {};
  (self as any).parseFlat = parseFlat; // called by browser_parser.py
  const loadParsers = (async () => {
    await Parser.init({ locateFile: () => `${VENDOR}web-tree-sitter.wasm` });
    for (const name of LANGUAGES) await loadGrammar(name);
    parser = new Parser();
  })();
  const failed = unreadable();
  failed.catch(() => {}); // it may come after another failure
  const loadPython = (async () => {
    const { loadPyodide } = await import(/* @vite-ignore */ `${VENDOR}pyodide.mjs`);
    const [runtime, engine] = await Promise.all([
      Promise.race([loadPyodide({ indexURL: VENDOR }), failed]),
      fetch(`${VENDOR}engine.zip`).then((r) => {
        if (!r.ok) throw new Error(`The engine could not be downloaded (${r.status})`);
        return r.arrayBuffer();
      }),
    ]);
    runtime.unpackArchive(engine, "zip");
    return runtime.pyimport("codedna.web");
  })();
  [python] = await Promise.all([loadPython, loadParsers]);
  done();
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
    const value = op === "init" ? await start(args[0] === true) : toPlain(python[op](...args));
    post.postMessage({ id, ok: true, value });
  } catch (error) {
    post.postMessage({ id, ok: false, error: String(error).trim().split("\n").at(-1) });
  }
}

let last = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Request>) => void (last = last.then(() => answer(data))); // in the order asked
