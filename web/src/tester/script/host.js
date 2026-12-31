/**
 * Runs a student's JavaScript or TypeScript on every test, and reports as engine/codedna/sandbox.py does for Python.
 * The program runs in QuickJS, an engine of its own inside this worker, so it can't see the worker, the frame or
 * the page. The worker itself sits in the sealed area like Python's: see runner.html.
 */
import baseVariant from "@jitl/quickjs-wasmfile-release-sync";
import { newQuickJSWASMModuleFromVariant, newVariant } from "quickjs-emscripten-core";
import { transform } from "sucrase";
import WORLD from "virtual:world"; // world.js in one piece, as text: see scripts/script-runner.mjs

const MEMORY = 256 * 1024 * 1024;
const STACK = 256 * 1024; // more would break the engine around it before it notices
const TYPED = /\.[cm]?tsx?$/i, MARKUP = /\.[jt]sx$/i;
/** import and export at the start of a line. A line inside a long text can look the same, which does no harm. */
const MODULE = /^[ \t]*(?:import(?:[ \t]*[{*"']|[ \t]+[\w$*{"'])|export[ \t]*(?:[{*]|default|const|let|var|function|class|async|type|interface|enum|abstract|declare))/m;

/** The file as QuickJS can read it, with every line in its place. */
function readable(path, text) {
  const transforms = [...(TYPED.test(path) ? ["typescript"] : []), ...(MARKUP.test(path) ? ["jsx"] : []), ...(MODULE.test(text) ? ["imports"] : [])];
  if (!transforms.length) return watched(text);
  return watched(transform(text, { transforms, disableESTransforms: true, production: true, preserveDynamicImport: false, injectCreateRequireForImportRequire: false }).code);
}

/**
 * Calls of async functions at the start of a line, such as `main();`, whose promise nobody looks at. Node reports
 * an error in them; QuickJS can't. So world.js gets the promise.
 */
function watched(code) {
  const names = [...code.matchAll(/\basync\s+function\s+([\w$]+)|\b([\w$]+)\s*=\s*async\b/g)].map((m) => m[1] ?? m[2]);
  const calls = names.length ? new RegExp(`^(?=(?:${names.map((n) => n.replaceAll("$", "\\$")).join("|")})\\()`, "gm") : null;
  return (calls ? code.replace(calls, "__watch=") : code).replace(/(^|[;}]\s*\n)(\s*)(?=\(async\b)/g, "$1$2__watch=");
}

export async function start(wasm) {
  const wasmModule = await WebAssembly.compile(wasm);
  const fresh = () => newQuickJSWASMModuleFromVariant(newVariant(baseVariant, { wasmModule }));
  let quickjs = await fresh();
  return async (request, report) => {
    const asked = JSON.parse(request);
    for (const [i, test] of asked.tests.entries()) {
      report(JSON.stringify({ start: i }));
      const { stop, unclean, ...result } = one(quickjs, { ...asked, test }, (early) => report(JSON.stringify({ case: i, ...early })));
      if (!stop) report(JSON.stringify({ case: i, ...result }));
      if (stop || result.status === "memory") return;
      if (unclean) quickjs = await fresh();
    }
  };
}

function one(quickjs, { files, main, kind, test, outputLimit }, early) {
  const runtime = quickjs.newRuntime({ memoryLimitBytes: MEMORY, maxStackSizeBytes: STACK });
  const vm = runtime.newContext();
  const sources = new Map(files.map((f) => [f.path, f.text.replace(/^\uFEFF/, "").replace(/^#!.*/, "")]));
  let output = "", stopped = false, over = false;
  const began = performance.now();
  runtime.setInterruptHandler(() => stopped || over);

  const host = vm.newObject();
  const give = (name, fn) => vm.newFunction(name, fn).consume((f) => vm.setProp(host, name, f));
  give("out", (text) => {
    if (stopped || over) return;
    output += JSON.parse(vm.getString(text));
    if (output.length <= outputLimit) return;
    over = true; // told at once: a program that catches everything would never get back here
    early({ status: "output_limit", output: output.slice(0, outputLimit), detail: "", path: null, line: null });
    throw new Error("Too much output");
  });
  give("stop", () => void (stopped = true));
  give("clear", () => void (output = ""));
  give("clock", () => vm.newNumber(performance.now() - began));
  give("compile", (where, wanted) => {
    const path = vm.getString(where);
    const wrong = (message, line) => {
      const error = vm.newError({ name: "SyntaxError", message });
      const place = vm.unwrapResult(vm.evalCode(`(${JSON.stringify({ path, line })})`));
      vm.setProp(error, "place", place);
      place.dispose();
      return { error };
    };
    let code;
    try {
      code = readable(path, sources.get(path));
    } catch (error) {
      const [, message, line] = /^(?:Error transforming [^:]*: )?(.*?)(?: \((\d+):\d+\))?$/s.exec(error.message);
      return wrong(message, line ? Number(line) : null);
    }
    // On the first line, so that lines keep their numbers. The last function reaches what the file itself declares.
    const around = (kind) => `(${kind} (exports, require, module, __filename, __dirname, __reach) { __reach((n) => { try { return eval(n); } catch { return undefined; } }); ${code}\n})`;
    let made = vm.evalCode(around("function"), path);
    if (made.error && /\bawait\b/.test(code) && vm.typeof(wanted) !== "undefined") {
      const again = vm.evalCode(around("async function"), path); // await outside every function
      if (again.error) again.error.dispose();
      else {
        made.error.dispose();
        made = again;
      }
    }
    if (!made.error) return made.value;
    const said = vm.dump(made.error);
    made.error.dispose();
    const line = /:(\d+)(?::\d+)?\)?\s*$/m.exec(String(said?.stack ?? ""))?.[1];
    return wrong(String(said?.message ?? said), line ? Number(line) : null);
  });
  vm.setProp(vm.global, "__host", host);
  host.dispose();

  const jobs = () => {
    for (;;) {
      const done = runtime.executePendingJobs(1000);
      if (done.error) {
        done.error.dispose();
        return false;
      }
      if (!done.value) return true;
    }
  };
  /** Calls one of world.js's functions. Undefined if the program was stopped or the engine gave up. */
  const call = (name, ...args) => {
    const texts = args.map((a) => vm.newString(a));
    const world = vm.getProp(vm.global, "__codedna"), fn = vm.getProp(world, name);
    const said = vm.callFunction(fn, world, ...texts);
    const value = said.error ? undefined : vm.dump(said.value);
    if (said.error) trouble ??= vm.dump(said.error);
    (said.error ?? said.value).dispose();
    for (const h of [fn, world, ...texts]) h.dispose();
    return value;
  };
  let trouble, unclean = false;
  const settle = () => {
    do {
      while (!stopped && !over && call("ticks")); // process.nextTick comes before promises, and both before timers
      if (stopped || over || !jobs()) return;
    } while (!stopped && !over && (call("ticks") || call("tick")));
  };
  let result = { status: "error", detail: "The program could not be run", path: null, line: null };
  try {
    const world = vm.evalCode(`globalThis.Atomics = {}; (function (URL) { ${WORLD}\n})(class {})`, "world.js");
    if (world.error) throw new Error(`world.js: ${JSON.stringify(vm.dump(world.error))}`);
    world.value.dispose();
    call("begin", JSON.stringify({ files: [...sources].map(([path, text]) => ({ path, text })), main, kind, test }));
    settle();
    if (kind === "function" && !over) {
      stopped = false; // a program that ended itself may still have defined the function
      call("call");
      settle();
    }
    if (over) return { stop: true };
    stopped = false;
    const said = call("end", output);
    if (said) result = JSON.parse(said);
    else if (/memory/.test(String(trouble?.message ?? trouble))) result = { status: "memory", detail: "", path: null, line: null };
  } finally {
    try {
      vm.dispose();
      runtime.dispose();
    } catch {
      unclean = true; // a program that was stopped can leave things behind that the engine won't let go of
    }
  }
  const full = result.output ?? output;
  if (full.length > outputLimit) {
    early({ status: "output_limit", output: full.slice(0, outputLimit), detail: "", path: null, line: null });
    return { stop: true };
  }
  return { status: result.status, output: kind === "function" && result.status !== "ok" ? "" : full, detail: result.detail ?? "", path: result.path ?? null, line: result.line ?? null, unclean };
}
