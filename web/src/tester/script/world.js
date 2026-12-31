/**
 * What a student's JavaScript finds around it: printing, input, timers and a few of Node's modules. It runs
 * inside QuickJS, in a new world for every test, and has nothing of the browser. host.js talks to it through
 * the functions in `__host`; whatever happens in here is untrusted.
 */
import { format, inspect } from "node-inspect-extracted";

const host = globalThis.__host;
delete globalThis.__host;
delete globalThis.Atomics; // host.js put an empty one there, because the library above wants to see it
const G = globalThis;
Error.captureStackTrace ??= () => {}; // QuickJS notes the place by itself

/** An error that says why we can't go on, which is not the student's mistake. */
class Why extends Error {
  constructor(status, detail) {
    super(detail);
    this.why = { status, detail };
  }
}
const cant = (what) => new Why("unsupported", what);
const noMoreInput = () => new Why("more_input", "");
const hide = (object, name, value) => Object.defineProperty(object, name, { value, writable: true, configurable: true, enumerable: false });

// ---- printing ----------------------------------------------------------------------

let indent = "";
const print = (text) => host.out(JSON.stringify(String(text))); // as JSON, because a text ends at its first \0 on the way out
/** QuickJS writes no name on top of an error's stack, and the rest would name our own files. */
const plain = (v) => (v instanceof Error ? { [inspect.custom]: () => `${v.name}: ${v.message}` } : v);
const line = (...args) => {
  const text = typeof args[0] === "string" ? format(...args.map((a, i) => (i ? plain(a) : a))) : args.map((a) => (typeof a === "string" ? a : inspect(plain(a)))).join(" ");
  print(`${indent ? text.replace(/^/gm, indent) : text}\n`);
};
const quiet = () => {}; // what goes to the error stream isn't part of the answer
const counts = new Map();
function table(rows) {
  if (rows === null || typeof rows !== "object") return line(rows);
  const list = rows instanceof Map || rows instanceof Set ? [...rows] : rows;
  const keys = [], body = [];
  let values = false;
  for (const at of Object.keys(list)) {
    const row = list[at], cells = {};
    if (row !== null && typeof row === "object") for (const k of Object.keys(row)) (keys.includes(k) || keys.push(k), (cells[k] = inspect(row[k], { depth: 0 })));
    else (values = true), (cells["\0"] = inspect(row));
    body.push([at, cells]);
  }
  const heads = ["(index)", ...keys, ...(values ? ["Values"] : [])];
  const lines = body.map(([at, cells]) => [at, ...keys.map((k) => cells[k] ?? ""), ...(values ? [cells["\0"] ?? ""] : [])]);
  const wide = heads.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i].length)) + 2);
  const draw = (l) => `│${l.map((c, i) => ` ${c.padEnd(wide[i] - 1)}`).join("│")}│`;
  const rule = (a, b, c) => a + wide.map((w) => "─".repeat(w)).join(b) + c;
  line([rule("┌", "┬", "┐"), draw(heads), rule("├", "┼", "┤"), ...lines.map(draw), rule("└", "┴", "┘")].join("\n"));
}
G.console = {
  log: line, info: line, debug: line, dir: (v, o) => print(`${inspect(v, o)}\n`), table, error: quiet, warn: quiet, trace: quiet, assert: quiet,
  group: (...a) => (a.length && line(...a), (indent += "  ")), groupCollapsed: (...a) => G.console.group(...a), groupEnd: () => (indent = indent.slice(2)),
  count: (name = "default") => (counts.set(name, (counts.get(name) ?? 0) + 1), line(`${name}: ${counts.get(name)}`)), countReset: (name = "default") => counts.delete(name),
  time: quiet, timeEnd: quiet, timeLog: quiet, clear: quiet,
};
const NO_PAGE = "a web page";
/** A program for a web page may still only print. <br> ends a line, as it would there. */
const written = (...parts) => print(parts.join("").replace(/<br\s*\/?>/gi, "\n"));
G.document = new Proxy({ write: written, writeln: (...p) => (written(...p), print("\n")) }, {
  get(own, name) {
    if (typeof name === "symbol" || name in own) return own[name];
    throw cant(NO_PAGE);
  },
});
hide(G, "document", G.document);

// ---- input -------------------------------------------------------------------------

let input = "", at = 0;
const rest = () => {
  const text = input.slice(at);
  at = input.length;
  return text;
};
const nextLine = () => {
  if (at >= input.length) return null;
  let end = input.indexOf("\n", at);
  if (end < 0) end = input.length;
  const text = input.slice(at, end);
  at = end + 1;
  return text.replace(/\r$/, "");
};
/** Like the browser's, but the question isn't part of the answer. */
hide(G, "prompt", () => {
  const text = nextLine();
  if (text === null) throw noMoreInput();
  return text;
});
hide(G, "alert", (text) => line(text));

// ---- time: nobody waits. A timer comes when nothing earlier is left, and the clock jumps there ----

let now = 0, timers = [], number = 0;
const later = (wait, repeat) => (fn, ms = 0, ...args) => {
  if (typeof fn !== "function") throw new TypeError("The \"callback\" argument must be of type function.");
  const every = Math.max(1, Number(ms) || 0);
  const timer = { id: ++number, due: now + (wait ? every : 0), fn: () => fn(...args), every: repeat ? every : 0, ref: () => timer, unref: () => timer, hasRef: () => true, [Symbol.toPrimitive]: () => timer.id };
  timers.push(timer);
  return timer;
};
const cancel = (timer) => void (timers = timers.filter((t) => t !== timer && t.id !== timer));
hide(G, "setTimeout", later(true, false));
hide(G, "setInterval", later(true, true));
hide(G, "setImmediate", (fn, ...args) => later(false, false)(fn, 0, ...args));
for (const name of ["clearTimeout", "clearInterval", "clearImmediate"]) hide(G, name, cancel);
hide(G, "queueMicrotask", (fn) => void Promise.resolve().then(fn));
const RealDate = Date, began = RealDate.now();
hide(RealDate, "now", () => began + now + (host.clock() | 0));
hide(G, "performance", { now: () => now + host.clock(), timeOrigin: began, mark: quiet, measure: quiet });

/** Runs what comes next. False when nothing is left to wait for. */
function tick() {
  if (!timers.length) return feed();
  const next = timers.reduce((a, b) => (b.due < a.due || (b.due === a.due && b.id < a.id) ? b : a));
  if (next.due > now && feed()) return true; // input is there already, so it comes before anything that waits
  now = Math.max(now, next.due);
  if (next.every) next.due = now + next.every;
  else cancel(next);
  next.fn();
  return true;
}

let waiting = []; // for process.nextTick
/** Whether there was anything to do. */
const ticks = () => {
  const all = waiting;
  waiting = [];
  for (const fn of all) fn();
  return all.length > 0;
};

// ---- events, standard input and readline ----------------------------------------------

class EventEmitter {
  on(name, fn) {
    hide(this, "_heard", this._heard ?? new Map());
    this._heard.set(name, [...(this._heard.get(name) ?? []), fn]);
    this._added?.(name);
    return this;
  }
  once(name, fn) {
    const one = (...args) => (this.off(name, one), fn.apply(this, args));
    one.listener = fn;
    return this.on(name, one);
  }
  off(name, fn) {
    this._heard?.set(name, (this._heard.get(name) ?? []).filter((f) => f !== fn && f.listener !== fn));
    return this;
  }
  emit(name, ...args) {
    const all = this._heard?.get(name) ?? [];
    if (!all.length && name === "error") throw args[0] instanceof Error ? args[0] : new Error(`Unhandled error. (${inspect(args[0])})`);
    for (const fn of all) fn.apply(this, args);
    return all.length > 0;
  }
  listeners(name) { return (this._heard?.get(name) ?? []).map((f) => f.listener ?? f); }
  listenerCount(name) { return this._heard?.get(name)?.length ?? 0; }
  eventNames() { return [...(this._heard?.keys() ?? [])]; }
  removeAllListeners(name) { return name === undefined ? this._heard?.clear() : this._heard?.delete(name), this; }
  setMaxListeners() { return this; }
}
EventEmitter.prototype.addListener = EventEmitter.prototype.on;
EventEmitter.prototype.removeListener = EventEmitter.prototype.off;
EventEmitter.EventEmitter = EventEmitter;
EventEmitter.once = (emitter, name) => new Promise((resolve) => emitter.once(name, (...args) => resolve(args)));

let sources = []; // what still gives input: each returns whether it did something
const feed = () => {
  for (const source of [...sources]) if (source()) return true;
  return false;
};

class Stdin extends EventEmitter {
  fd = 0;
  isTTY = false;
  _added(name) {
    if (!["data", "end", "readable", "close"].includes(name) || this.flowing) return;
    this.flowing = true;
    let step = 0;
    const source = () => {
      if (step === 0) {
        step = 1;
        if (this.listenerCount("readable")) this.emit("readable");
        else if (at < input.length && this.listenerCount("data")) this.emit("data", rest());
        return true;
      }
      sources = sources.filter((s) => s !== source);
      this.ended = true;
      this.emit("end");
      this.emit("close");
      return true;
    };
    sources.push(source);
  }
  read() { return at < input.length ? rest() : null; }
  setEncoding() { return this; }
  resume() { return this; }
  pause() { return this; }
  ref() { return this; }
  unref() { return this; }
  setRawMode() { return this; }
  pipe() { throw cant("streams (pipe)"); }
  async *[Symbol.asyncIterator]() {
    if (at < input.length) yield rest();
  }
}
const stdin = new Stdin();

class Interface extends EventEmitter {
  constructor({ input: from = stdin } = {}) {
    super();
    hide(this, "from", from);
    hide(this, "asked", []);
    hide(this, "source", () => this.pump());
    sources.push(this.source);
  }
  /**
   * Lines wait until somebody wants one. Node throws away those that come while nobody asks, but a person at
   * a keyboard waits for the question, and that is what the program was written for.
   */
  pump() {
    if (this.closed || (!this.asked.length && !this.listenerCount("line"))) {
      if (!this.closed && !this.reading) (this.close(), true);
      return !!this.reading && !this.closed && this.reading();
    }
    const text = nextLine();
    if (text === null) {
      if (this.asked.length) this.unanswered = true;
      this.close();
      return true;
    }
    const answer = this.asked.shift();
    if (answer) answer(text);
    else this.emit("line", text);
    return true;
  }
  question(_, options, answer = options) {
    if (this.closed) throw Object.assign(new Error("readline was closed"), { code: "ERR_USE_AFTER_CLOSE" });
    this.asked.push(answer);
  }
  prompt() {}
  setPrompt() {}
  getPrompt() { return "> "; }
  write() {}
  pause() { return this; }
  resume() { return this; }
  close() {
    if (this.closed) return;
    this.closed = true;
    sources = sources.filter((s) => s !== this.source);
    this.emit("close");
  }
  [Symbol.asyncIterator]() {
    this.reading = () => false;
    return {
      next: async () => {
        const value = this.closed ? null : nextLine();
        if (value === null) this.close();
        return value === null ? { done: true, value: undefined } : { done: false, value };
      },
      return: async () => (this.close(), { done: true, value: undefined }),
      [Symbol.asyncIterator]() { return this; },
    };
  }
}
const interfaces = [];
const createInterface = (options) => {
  const one = new Interface(options);
  interfaces.push(one);
  return one;
};
const promised = (options) => {
  const one = createInterface(options);
  one.question = (text) => new Promise((answer) => Interface.prototype.question.call(one, text, answer));
  return one;
};

// ---- modules -----------------------------------------------------------------------

const EXIT = Symbol("exit");
let exited = false;
const exit = () => {
  exited = true;
  host.stop(); // even a program that catches everything ends here
  throw { [EXIT]: true };
};
const stdout = Object.assign(new EventEmitter(), { fd: 1, isTTY: false, columns: 80, write: (text, ...more) => (print(text), more.at(-1)?.call?.(), true), end: (text) => void (text !== undefined && print(text)), cork: quiet, uncork: quiet });
G.process = Object.assign(new EventEmitter(), {
  argv: ["node", "main.js"], env: {}, platform: "linux", version: "v26.0.0", versions: { node: "26.0.0" }, pid: 1, arch: "x64", exitCode: undefined,
  stdin, stdout, stderr: { fd: 2, isTTY: false, write: () => true, end: quiet, on: quiet }, exit, cwd: () => "/", uptime: () => (now + host.clock()) / 1000,
  nextTick: (fn, ...args) => void waiting.push(() => fn(...args)), hrtime: Object.assign((before = [0, 0]) => {
    const t = now + host.clock();
    return [Math.floor(t / 1000) - before[0], Math.floor((t % 1000) * 1e6) - before[1]];
  }, { bigint: () => BigInt(Math.floor((now + host.clock()) * 1e6)) }),
  memoryUsage: () => ({ rss: 0, heapTotal: 0, heapUsed: 0, external: 0 }), emitWarning: quiet, abort: exit,
});
hide(G, "process", G.process);
hide(G, "console", G.console);
hide(G, "global", G);
hide(G, "structuredClone", (value) => {
  const seen = new Map();
  const copy = (v) => {
    if (typeof v === "function" || typeof v === "symbol") throw new TypeError(`${String(v)} could not be cloned.`);
    if (v === null || typeof v !== "object") return v;
    if (seen.has(v)) return seen.get(v);
    const made = Array.isArray(v) ? [] : v instanceof Map ? new Map() : v instanceof Set ? new Set() : v instanceof Date ? new Date(v) : v instanceof RegExp ? new RegExp(v) : ArrayBuffer.isView(v) ? v.slice() : {};
    seen.set(v, made);
    if (v instanceof Map) for (const [k, x] of v) made.set(copy(k), copy(x));
    else if (v instanceof Set) for (const x of v) made.add(copy(x));
    else if (!(v instanceof Date || v instanceof RegExp || ArrayBuffer.isView(v))) for (const k of Object.keys(v)) made[k] = copy(v[k]);
    return made;
  };
  return copy(value);
});

const files = new Map(); // the student's own, by path
const clean = (path) => {
  const parts = [];
  for (const part of String(path).replaceAll("\\", "/").split("/")) if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  return parts.join("/");
};
const folder = (path) => path.split("/").slice(0, -1).join("/");
const STANDARD_INPUT = new Set([0, "/dev/stdin", "/proc/self/fd/0"]);
const noFile = (path) => Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), { code: "ENOENT", errno: -2, syscall: "open", path });
const readFile = (path) => {
  if (STANDARD_INPUT.has(path)) return rest();
  if (!files.has(clean(path))) throw noFile(path);
  return files.get(clean(path));
};
const writeFile = (path, text) => (path === 1 || path === "/dev/stdout" ? print(text) : path === 2 || path === "/dev/stderr" ? undefined : void files.set(clean(path), String(text)));
const called = (fn) => (...args) => {
  const done = args.pop();
  let result, error = null;
  try { result = fn(...args); } catch (e) { error = e; }
  G.setImmediate(() => done(error, result));
};
const fs = {
  readFileSync: readFile, writeFileSync: writeFile, writeSync: (fd, text) => (writeFile(fd, text), String(text).length),
  appendFileSync: (path, text) => (typeof path === "number" ? writeFile(path, text) : void files.set(clean(path), (files.get(clean(path)) ?? "") + text)),
  existsSync: (path) => STANDARD_INPUT.has(path) || files.has(clean(path)), readFile: called(readFile), writeFile: called(writeFile),
  promises: { readFile: async (path) => readFile(path), writeFile: async (path, text) => writeFile(path, text) },
  createReadStream: (path) => { if (STANDARD_INPUT.has(path)) return stdin; throw cant("file streams"); },
};
const same = (a, b) => inspect(a, { depth: 20, sorted: true }) === inspect(b, { depth: 20, sorted: true });
const failed = (message, usual) => { throw message instanceof Error ? message : Object.assign(new Error(message ?? usual), { name: "AssertionError", code: "ERR_ASSERTION" }); };
const assert = Object.assign((ok, message) => ok || failed(message, "The expression evaluated to a falsy value"), {
  equal: (a, b, m) => a == b || failed(m, `${inspect(a)} == ${inspect(b)}`), notEqual: (a, b, m) => a != b || failed(m, `${inspect(a)} != ${inspect(b)}`),
  strictEqual: (a, b, m) => Object.is(a, b) || failed(m, "Expected values to be strictly equal"), notStrictEqual: (a, b, m) => !Object.is(a, b) || failed(m, "Expected values not to be strictly equal"),
  deepEqual: (a, b, m) => same(a, b) || failed(m, "Expected values to be deeply equal"), deepStrictEqual: (a, b, m) => same(a, b) || failed(m, "Expected values to be strictly deep-equal"),
  throws: (fn, m) => { try { fn(); } catch { return; } failed(typeof m === "string" ? m : undefined, "Missing expected exception."); }, fail: (m) => failed(m, "Failed"),
});
assert.ok = assert;
assert.strict = assert;
const join = (...parts) => {
  const whole = parts.filter(Boolean).join("/");
  return (whole.startsWith("/") ? "/" : "") + clean(whole) || ".";
};
const path = { join, resolve: (...p) => `/${clean(p.join("/"))}`, dirname: (p) => folder(p) || ".", basename: (p, end = "") => { const b = String(p).split("/").at(-1); return end && b.endsWith(end) ? b.slice(0, -end.length) : b; }, extname: (p) => /[^/](\.[^./]*)$/.exec(p)?.[1] ?? "", normalize: join, sep: "/" };
const promisify = (fn) => (...args) => new Promise((resolve, reject) => fn(...args, (error, value) => (error ? reject(error) : resolve(value))));
const whole = (text) => (/^\s*[-+]?\d+\s*$/.test(text) ? parseInt(text, 10) : NaN);
const asked = (read) => () => { const v = read(G.prompt()); return v; };
const BUILT_IN = {
  fs, "fs/promises": fs.promises, events: EventEmitter, assert, "assert/strict": assert, path, "path/posix": path,
  readline: { createInterface, Interface, promises: { createInterface: promised }, clearLine: quiet, cursorTo: quiet }, "readline/promises": { createInterface: promised, Interface },
  util: { inspect, format, promisify, isDeepStrictEqual: same, types: {}, inherits: (a, b) => Object.setPrototypeOf(a.prototype, b.prototype) },
  os: { EOL: "\n", platform: () => "linux", cpus: () => [{}] }, perf_hooks: { performance: G.performance }, process: G.process, console: G.console,
  timers: { setTimeout: G.setTimeout, setInterval: G.setInterval, setImmediate: G.setImmediate, clearTimeout: cancel, clearInterval: cancel },
  "timers/promises": { setTimeout: (ms, value) => new Promise((resolve) => G.setTimeout(resolve, ms, value)) },
  // Two small packages that courses use so that input is as easy as in a browser.
  "prompt-sync": () => G.prompt,
  "readline-sync": { question: G.prompt, prompt: G.prompt, questionInt: asked(whole), questionFloat: asked(Number), keyIn: G.prompt, keyInYN: () => /^y/i.test(G.prompt()) },
};

const loaded = new Map();
function find(name, from) {
  const base = clean(name.startsWith("/") ? name : `${folder(from)}/${name}`);
  return [base, ...["js", "ts", "mjs", "cjs", "mts", "cts", "jsx", "tsx", "json"].flatMap((end) => [`${base}.${end}`, `${base}/index.${end}`]), ...["ts", "tsx"].map((end) => base.replace(/\.[cm]?jsx?$/, `.${end}`))].find((p) => files.has(p));
}
function load(where, main = false) {
  if (loaded.has(where)) return loaded.get(where).exports;
  const module = { exports: {}, id: where, filename: `/${where}`, loaded: false, children: [], paths: [] };
  loaded.set(where, module);
  if (where.endsWith(".json")) return (module.exports = JSON.parse(files.get(where)));
  const require = (name) => {
    if (typeof name !== "string") throw new TypeError('The "id" argument must be of type string.');
    if (/^\.{0,2}\//.test(name) || name === "." || name === "..") {
      const found = find(name, where);
      if (!found) throw Object.assign(new Error(`Cannot find module '${name}'`), { code: "MODULE_NOT_FOUND" });
      return load(found);
    }
    const known = name.replace(/^node:/, "");
    if (Object.hasOwn(BUILT_IN, known)) return BUILT_IN[known];
    throw cant(name);
  };
  require.main = main ? module : loaded.get(first);
  require.resolve = (name) => name;
  require.cache = {};
  const run = host.compile(where, main ? wanted : "");
  const result = run.call(module.exports, module.exports, require, module, module.filename, `/${folder(where)}`, (look) => (reach = look));
  module.loaded = true;
  if (main && result && typeof result.then === "function") result.then(quiet, (error) => (broke ??= { error }));
  return module.exports;
}
let first = "", wanted = "", reach = null;
let broke = null; // an error that nothing caught

// ---- numbers and words as Node writes them, which has a large language library and QuickJS none ----

const group = (digits, indian) => (indian ? digits.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,") : digits.replace(/\B(?=(\d{3})+$)/g, ","));
const local = function (where, { minimumFractionDigits: least, maximumFractionDigits: most, useGrouping = true, ...more } = {}) {
  const place = where === undefined ? "en-US" : String(where);
  if (!/^en(-(US|GB|IN|AU|CA))?$/.test(place) || Object.keys(more).length) throw cant("numbers in the way of a country (toLocaleString)");
  const n = Number(this);
  if (!Number.isFinite(n)) return Number.isNaN(n) ? "NaN" : n < 0 ? "-∞" : "∞";
  least ??= Math.min(0, most ?? 0);
  const [digits, after = ""] = Math.abs(n).toFixed(Math.max(most ?? 3, least)).split(".");
  const kept = after.slice(0, least) + after.slice(least).replace(/0+$/, "");
  return `${n < 0 ? "-" : ""}${useGrouping ? group(digits, place === "en-IN") : digits}${kept ? `.${kept}` : ""}`;
};
hide(Number.prototype, "toLocaleString", local);
hide(BigInt.prototype, "toLocaleString", function (where) { return group(String(this), String(where) === "en-IN"); });
const bare = (text) => text.normalize("NFD").replace(/\p{M}/gu, "");
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
hide(String.prototype, "localeCompare", function (other, _, { numeric = false, sensitivity = "variant" } = {}) {
  const [a, b] = [String(this), String(other)];
  const pieces = (t) => (numeric ? t.match(/\d+|\D/g) ?? [] : [...t]);
  /** Signs come before digits, and digits before letters. */
  const rank = (p) => (/^\p{L}/u.test(p) ? 2 : /^\d/.test(p) ? 1 : 0);
  const by = (read) => {
    const [x, y] = [pieces(read(a)), pieces(read(b))];
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      const c = order(rank(x[i]), rank(y[i])) || (numeric && rank(x[i]) === 1 ? order(Number(x[i]), Number(y[i])) : order(x[i], y[i]));
      if (c) return c;
    }
    return order(x.length, y.length);
  };
  const base = by((t) => bare(t).toLowerCase());
  if (base || sensitivity === "base") return base;
  const accents = order(a.normalize("NFD").toLowerCase(), b.normalize("NFD").toLowerCase());
  if (accents || sensitivity === "accent") return accents;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] === a[i].toLowerCase() ? -1 : 1; // small letters first
  return 0;
});
/** The same numbers on every run, so that running the tests again gives the same result. */
let seed = 0x2f6e2b1;
hide(Math, "random", () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
});

// ---- calls written by the teacher in Python's way, and answers shown the same way (as sandbox.py does) ----

class Dict { constructor(entries) { this.entries = entries; } }
/** Reads `average([10, 20], 'x')`. The page has checked that it is one call with plain values. */
function readCall(text) {
  let i = 0;
  const wrong = () => { throw cant("this way of writing a call"); };
  const space = () => { while (/\s/.test(text[i] ?? "")) i++; };
  const take = (sign) => { space(); if (text[i] !== sign) wrong(); i++; };
  const is = (sign) => (space(), text[i] === sign && (i++, true));
  const word = () => { space(); const found = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(text.slice(i))?.[0]; if (!found) wrong(); i += found.length; return found; };
  const items = (end, one) => { const all = []; while (!is(end)) { all.push(one()); if (!is(",")) { take(end); break; } } return all; };
  const string = () => {
    let out = "";
    do {
      const quote = text[i], long = text.startsWith(quote.repeat(3), i) ? quote.repeat(3) : quote;
      i += long.length;
      while (!text.startsWith(long, i)) {
        if (i >= text.length) wrong();
        if (text[i] !== "\\") { out += text[i++]; continue; }
        const e = text[i + 1], simple = { n: "\n", t: "\t", r: "\r", "\\": "\\", "'": "'", '"': '"', 0: "\0", "\n": "" }[e];
        const hex = /^\\(?:x([\da-f]{2})|u([\da-f]{4})|U([\da-f]{8}))/i.exec(text.slice(i));
        if (simple !== undefined) (out += simple), (i += 2);
        else if (hex) (out += String.fromCodePoint(parseInt(hex[1] ?? hex[2] ?? hex[3], 16))), (i += hex[0].length);
        else (out += `\\${e}`), (i += 2);
      }
      i += long.length;
      space();
    } while (text[i] === "'" || text[i] === '"');
    return out;
  };
  const value = () => {
    space();
    const c = text[i];
    if (c === "'" || c === '"') return string();
    if (is("[")) return items("]", value);
    if (is("(")) { // (1) is a number, and (1,) and (1, 2) are lists
      const all = []; let comma = false;
      while (!is(")")) { all.push(value()); if (is(",")) comma = true; else { take(")"); break; } }
      return all.length === 1 && !comma ? all[0] : all;
    }
    if (is("{")) {
      if (is("}")) return {};
      const one = value();
      if (is(":")) {
        const pairs = [[one, value()]];
        if (is(",")) pairs.push(...items("}", () => { const k = value(); take(":"); return [k, value()]; }));
        else take("}");
        return pairs.every(([k]) => typeof k !== "object") ? Object.fromEntries(pairs) : wrong();
      }
      if (is(",")) return new Set([one, ...items("}", value)]);
      take("}");
      return new Set([one]);
    }
    const sign = /^[-+]\s*/.exec(text.slice(i))?.[0] ?? "";
    i += sign.length;
    const n = /^(?:0[xob][\da-f_]+|(?:\d[\d_]*)?\.?\d[\d_]*\.?(?:e[-+]?\d+)?)/i.exec(text.slice(i))?.[0];
    if (n) { i += n.length; if (/[jJ]/.test(text[i] ?? "")) wrong(); return (sign[0] === "-" ? -1 : 1) * Number(n.replaceAll("_", "")); }
    const w = word();
    return w === "True" ? true : w === "False" ? false : w === "None" ? null : wrong();
  };
  const name = word();
  take("(");
  const args = items(")", () => {
    const before = i;
    if (/^\s*[\p{L}_]\w*\s*=[^=]/u.test(text.slice(i))) throw cant("calls with named values, such as f(x=1), in JavaScript");
    i = before;
    return value();
  });
  return { name, args };
}
const quoted = (text) => {
  const mark = text.includes("'") && !text.includes('"') ? '"' : "'";
  return mark + text.replace(/[\\\n\r\t]|\p{Cc}/gu, (c) => ({ "\\": "\\\\", "\n": "\\n", "\r": "\\r", "\t": "\\t" })[c] ?? `\\x${c.charCodeAt(0).toString(16).padStart(2, "0")}`).replaceAll(mark, `\\${mark}`) + mark;
};
function shown(v, seen = []) {
  if (v === undefined || v === null) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "string") return quoted(v);
  if (typeof v === "bigint") return String(v);
  if (typeof v === "number") return Number.isNaN(v) ? "nan" : Number.isFinite(v) ? (Object.is(v, -0) ? "0" : String(v)) : v < 0 ? "-inf" : "inf";
  if (typeof v !== "object") return String(v);
  if (seen.includes(v)) return "...";
  const inner = [...seen, v], one = (x) => shown(x, inner);
  if (Array.isArray(v) || (ArrayBuffer.isView(v) && v.length !== undefined)) return `[${Array.from(v, one).join(", ")}]`;
  if (v instanceof Set) return v.size ? `{${[...v].map(one).sort().join(", ")}}` : "set()";
  if (v instanceof Map) return `{${[...v].map(([k, x]) => `${one(k)}: ${one(x)}`).sort().join(", ")}}`;
  // The keys of an object are always text in JavaScript. Those that are whole numbers were most likely written as numbers.
  if (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
    return `{${Object.keys(v).map((k) => `${/^(0|-?[1-9]\d{0,14})$/.test(k) ? k : quoted(k)}: ${one(v[k])}`).sort().join(", ")}}`;
  return inspect(v);
}

// ---- what went wrong -----------------------------------------------------------------

/** Names that a browser or Node has and this place doesn't. Using one isn't a mistake. */
const ELSEWHERE = {
  [NO_PAGE]: ["window", "navigator", "location", "localStorage", "sessionStorage", "HTMLElement", "XMLHttpRequest", "Image", "Audio", "requestAnimationFrame", "confirm", "$", "jQuery"],
  "the internet": ["fetch", "WebSocket", "Request", "Response", "Headers"],
};
const ALONE = new Set(["Buffer", "Intl", "URL", "URLSearchParams", "TextEncoder", "TextDecoder", "AbortController", "Blob", "crypto", "Worker", "MessageChannel", "Bun", "Deno", "React", "WebAssembly", "SharedArrayBuffer", "Atomics", "btoa", "atob", "EventTarget", "Event"]);
function explain(error) {
  if (error && typeof error === "object" && error[EXIT]) return null;
  if (error instanceof Why) return { ...error.why, path: null, line: null };
  const object = error !== null && typeof error === "object";
  const name = object ? String(error.name ?? "Error") : "Error", message = object ? String(error.message ?? "") : `Uncaught ${inspect(error)}`;
  const missing = name === "ReferenceError" && /^'?([\w$]+)'? is not defined/.exec(message)?.[1];
  if (missing) {
    const what = Object.keys(ELSEWHERE).find((k) => ELSEWHERE[k].includes(missing)) ?? (ALONE.has(missing) ? missing : null);
    if (what) return { status: "unsupported", detail: what, path: null, line: null };
  }
  if (name === "InternalError" && /out of memory/.test(message)) return { status: "memory", detail: "", path: null, line: null };
  const places = [...String(object ? (error.stack ?? "") : "").matchAll(/(?:\(|at )([^\s()]+?):(\d+)(?::\d+)?\)?$/gm)].filter(([, p]) => files.has(p));
  const place = error?.place ?? (places.length ? { path: places[0][1], line: Number(places[0][2]) } : { path: null, line: null });
  const known = name === "InternalError" && /stack overflow/.test(message) ? "RangeError: Maximum call stack size exceeded" : message ? `${name}: ${message.replace(/^'([\w$]+)'(?= is not defined)/, "$1")}` : name;
  return { status: "error", detail: known.slice(0, 500), ...place };
}

// ---- what host.js calls ----------------------------------------------------------------

const guarded = (work) => {
  try { return work(); } catch (error) { broke ??= { error }; return false; }
};
/** host.js writes `__watch=` before a call of an async function that nobody waits for, so that its error isn't lost. */
Object.defineProperty(G, "__watch", { set(promise) { if (promise && typeof promise.then === "function") promise.then(quiet, (error) => (broke ??= { error })); } });
const world = {
  begin(request) {
    const { files: own, main, kind, test } = JSON.parse(request);
    for (const file of own) files.set(file.path, file.text);
    first = main;
    if (kind === "function") guarded(() => (wanted = readCall(test)));
    else input = test;
    if (!broke) guarded(() => load(main, true));
  },
  tick: () => !broke && !exited && guarded(tick),
  ticks: () => !broke && !exited && guarded(ticks),
  /** After the program: calls the function, if that is what is tested. Its promise is waited for with more ticks. */
  call() {
    if (typeof wanted !== "object") return;
    const { name, args } = wanted, camel = name.replace(/_+(\p{L})/gu, (_, c) => c.toUpperCase());
    const exported = loaded.get(first)?.exports;
    const fn = [reach?.(name), exported?.[name], exported?.default?.name === name ? exported.default : undefined, reach?.(camel), exported?.[camel]].find((f) => typeof f === "function");
    if (!fn) return broke && explain(broke.error) ? undefined : void (this.answer = { status: "missing_function", detail: name });
    broke = null;
    const before = args.map((a) => shown(a));
    host.clear();
    guarded(() => {
      const given = (result) => (this.answer = { result, args, before });
      const result = fn(...args);
      if (result && typeof result.then === "function") result.then(given, (error) => (broke ??= { error }));
      else given(result);
    });
  },
  end(printed) {
    const wrong = broke && explain(broke.error);
    if (wrong) return JSON.stringify(wrong);
    const { answer } = this;
    const fine = { status: "ok", detail: "", path: null, line: null };
    if (answer?.status) return JSON.stringify({ ...fine, ...answer });
    if (typeof wanted === "object") {
      if (!answer) return JSON.stringify({ ...fine, status: "error", detail: "The function gave a promise that never ended" });
      let { result, args, before } = answer, detail = "";
      if (result === undefined || result === null) {
        const at = args.findIndex(Array.isArray), changed = at >= 0 && shown(args[at]) !== before[at];
        if (printed.trim() && !changed) detail = `printed instead of returned: ${printed.trim()}`.slice(0, 500);
        else if (at >= 0) (result = args[at]), (detail = "returned nothing");
      }
      return JSON.stringify({ ...fine, detail, output: shown(result) });
    }
    if (!exited && interfaces.some((i) => i.unanswered)) return JSON.stringify({ ...fine, status: "more_input" });
    return JSON.stringify(fine);
  },
};
Object.defineProperty(G, "__codedna", { value: world });
