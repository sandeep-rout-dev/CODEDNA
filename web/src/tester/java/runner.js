/**
 * Runs a program that compiler.js made, on every test, and reports as engine/codedna/sandbox.py does. The program is
 * WebAssembly: it reaches only its own memory and the functions below. What it says on the error stream with a control
 * character in front comes from java/src/…/TCodeDna.java.
 */
import { load } from "../../../java/built/runtime.js";

const BEGAN = 1_767_225_600_000; // the clock starts at the same moment every time, as for C
const ENDED = "\x04", CRASHED = "\x01", CANT = "\x03", WANTED = "\x05";
class End extends Error {}

export function start(bytes) {
  return async (request, report) => {
    const asked = JSON.parse(request);
    for (const [i, test] of asked.tests.entries()) {
      report(JSON.stringify({ start: i }));
      const result = await one(bytes, test, asked.outputLimit, asked.files);
      report(JSON.stringify({ case: i, path: null, line: null, ...result }));
      if (result.status === "output_limit" || result.status === "memory") return;
    }
  };
}

async function one(bytes, input, limit, files) {
  const began = performance.now();
  let output = "", said = "", over = false, stopped = false, exited = false, seed = 0x2f6e2b1, skipped = 0, order = 0, failed = null;
  const time = () => performance.now() - began + skipped;
  const waiting = []; // what threads want to do, and when
  const end = () => {
    stopped = true;
    throw new End();
  };
  const maths = Object.fromEntries(Object.getOwnPropertyNames(Math).map((n) => [n, Math[n]]));
  maths.random = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296;
  const options = {
    onExit() {
      exited = true;
      end();
    },
    installImports(to) {
      to.teavmMath = maths;
      to.teavmDate.currentTimeMillis = () => BEGAN + Math.floor(time());
      to.teavmConsole.putcharStdout = (c) => {
        if (stopped) throw new End();
        output += String.fromCharCode(c);
        if (output.length > limit) {
          over = true;
          end();
        }
      };
      to.teavmConsole.putcharStderr = (c) => void (said = (said + String.fromCharCode(c)).slice(-4000));
      // Nobody waits for a thread that sleeps: the clock jumps to when it wakes up.
      to.teavmAsync = {
        offer: (what, run, at) => (waiting.push({ at: at - BEGAN, id: ++order, go: () => run(what) }), order),
        kill: (id) => void waiting.splice(0, waiting.length, ...waiting.filter((w) => w.id !== id)),
      };
    },
  };
  const guard = (go) => {
    try {
      return go();
    } catch (error) {
      if (!stopped) failed = error;
      stopped = true;
    }
  };
  let program;
  try {
    program = await load(bytes, options);
  } catch (error) {
    return { status: "unsupported", output: "", detail: /NOT IN TABLE/.test(String(error)) ? "a part of Java that isn't here" : `something this browser can't do: ${String(error?.message ?? error).slice(0, 200)}` };
  }
  const main = guard(() => program.exports.main([input]));
  main?.catch?.((error) => void (stopped || ((failed = error), (stopped = true))));
  await null;
  while (!stopped && waiting.length) {
    let next = 0;
    for (let i = 1; i < waiting.length; i++) if (waiting[i].at < waiting[next].at || (waiting[i].at === waiting[next].at && waiting[i].id < waiting[next].id)) next = i;
    const [{ at, go }] = waiting.splice(next, 1);
    skipped += Math.max(0, at - time());
    guard(go);
    await null;
  }
  return { output, ...verdict({ output, said, over, failed, exited, files }), ...(over ? { output: output.slice(0, limit) } : {}) };
}

/** What a run comes to. Exported for the tests. */
export function verdict({ output, said, over, failed, exited, files }) {
  if (over) return { status: "output_limit", detail: "" };
  const cant = said.split("\n").find((l) => l.startsWith(CANT));
  if (cant) return { status: "unsupported", detail: cant.slice(1, 500) };
  if (output.includes("\x02")) return { status: "unsupported", detail: "Java's own words for an error, which are different here" };
  if (failed) {
    const message = String(failed?.message ?? failed);
    const names = (word) => files.some((f) => f.text.includes(word));
    if (/call stack|stack overflow|recursion/i.test(message)) {
      if (names("StackOverflowError")) return { status: "unsupported", detail: "a catch for StackOverflowError" };
      return { status: "error", detail: "StackOverflowError: a recursion without an end?" };
    }
    if (/memory|allocation|array.*large/i.test(message)) return { status: "memory", detail: "" };
    return { status: "error", detail: `Crashed: ${message}`.slice(0, 500) };
  }
  const crash = said.split("\n").findLast((l) => l.startsWith(CRASHED) || l.startsWith(WANTED));
  if (crash?.startsWith(WANTED)) return { status: "more_input", detail: "" };
  if (crash) return { status: "error", detail: crash.slice(1).replace(/^java\.(?:lang|util|io|time|math)\.(?=\w+(?::|$))/, "").replace(/: \x02.*$/s, "").slice(0, 500) };
  if (!said.includes(ENDED) && !exited) return { status: "error", detail: "Every thread waits for another one, so the program would never end" };
  return { status: "ok", detail: "" };
}
