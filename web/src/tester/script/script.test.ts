// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeAll, describe, expect, test } from "vitest";
// @ts-expect-error -- a plain script, without types
import { QUICKJS, scriptRunner } from "../../../scripts/script-runner.mjs";
import type { RawCase } from "../types";

type Files = Record<string, string>;
let start: (wasm: Uint8Array) => Promise<(request: string, report: (r: string) => void) => Promise<void>>;
beforeAll(async () => void ({ start } = await import(/* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(await scriptRunner()).toString("base64")}`)), 60_000);

async function run(program: string | Files, tests: string[] = [""], kind = "program"): Promise<RawCase[]> {
  const files = typeof program === "string" ? { "main.js": program } : program;
  const cases: RawCase[] = [];
  await (await start(readFileSync(QUICKJS)))(JSON.stringify({ files: Object.entries(files).map(([path, text]) => ({ path, text })), main: Object.keys(files)[0], kind, tests, outputLimit: 64_000 }),
    (r) => { const { case: n, start: _, ...rest } = JSON.parse(r); if (n !== undefined) cases.push(rest); });
  return cases;
}
const one = async (...a: Parameters<typeof run>) => (await run(...a))[0];

const NUMBERS = "5\n10 20 30 40 50\n";
/** Written the ways students write; each must print what Node prints. */
const LIKE_NODE: Record<string, [string | Files, string]> = {
  "everything at once": [`const [n, ...a] = require("fs").readFileSync(0, "utf8").split(/\\s+/).filter(Boolean).map(Number);\nconsole.log(a.reduce((x, y) => x + y, 0) / n, Math.max(...a));`, NUMBERS],
  "lines as they come": [`const rl = require("readline").createInterface({ input: process.stdin, output: process.stdout, terminal: false });\nconst lines = [];\nrl.on("line", (l) => lines.push(l));\nrl.on("close", () => { console.log(lines.length, lines[1].split(" ")); });`, NUMBERS],
  "for await": [`import * as readline from "node:readline";\nconst rl = readline.createInterface({ input: process.stdin });\nlet n = 0;\nfor await (const line of rl) n += line.length;\nconsole.log({ n });`, NUMBERS],
  "chunks": [`let s = "";\nprocess.stdin.setEncoding("utf8");\nprocess.stdin.on("data", (c) => (s += c));\nprocess.stdin.on("end", () => { for (const w of s.trim().split(/\\s+/)) process.stdout.write(w + ";"); });`, NUMBERS],
  "how values are printed": [`class Point { constructor() { this.x = 1; this.tags = new Set(["a"]); } get twice() { return 2; } }
console.log(new Point(), [new Point()], { nested: { deep: { deeper: { deepest: 1 } } } }, [undefined, null, , 3], "it's", ["it's"], -0, [1.0, 2.5], 10n);
console.log(Array.from({ length: 120 }, (_, i) => i * i)); console.log(new Map([["a", [1, 2]], ["b", {}]]), Symbol("s"), () => 1, class A {}, /x/g, [["a", 1], ["b", 2]]);
console.log("%s has %d of %i, %j %o %%", "Asha", 3.5, 4.9, { a: 1 }, [1]); console.log(); console.log("a\\tb", [], {}, NaN, Infinity, 1e21, 1e-7, 0.1 + 0.2, 123456789012345680000);
console.log({ long: "x".repeat(60), other: "y".repeat(30), list: ["aaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbb", "cccccccccccccccccc"] }); console.log(new Date(0), [new Date(0)], Buffer === undefined);`.replace(", Buffer === undefined", ""), ""],
  "tables and groups": [`console.table([{ a: 1, b: "x" }, { a: 2, c: true }]);\nconsole.table([1, 2]);\nconsole.group("in"); console.log("side\\nways"); console.groupEnd(); console.count(); console.count("x"); console.count();`, ""],
  "order of waiting": [`setTimeout(() => console.log("timer 5"), 5);\nsetTimeout(() => console.log("timer 0"), 0);\nPromise.resolve().then(() => console.log("promise"));\nprocess.nextTick(() => console.log("tick"));\n(async () => { console.log("a"); await null; console.log("b"); })();\nconsole.log("now");`, ""],
  "text and sorting": [`const w = ["banana", "Äpfel", "apple", "Cherry", "apple2", "apple10", "éclair", "zebra"];\nconsole.log(w.sort((a, b) => a.localeCompare(b)), [10, 9, 1].sort(), "ß".toUpperCase(), "İ".length, [..."👩‍💻é"].length, "a-b_c".split(/[-_]/));\nconsole.log((1234567.891).toLocaleString("en-US"), (0.5).toLocaleString("en-US", { minimumFractionDigits: 2 }), (12345678).toLocaleString("en-IN"), (5).toString(2).padStart(8, "0"), (25).toFixed(2));`, ""],
  "modern language": [`const o = { a: { b: [1, 2, 3] } }; const { a: { b: [first, ...rest] } } = o;\nclass S { #n = 1; static make() { return new S(); } inc() { this.#n ??= 0; return ++this.#n; } }\nfunction* g() { yield* [1, 2]; }\nconsole.log(first, rest, o?.x?.y ?? "none", S.make().inc(), [...g()], Object.entries({ x: 1 }), [3, 1, 2].toSorted(), [1, [2, [3]]].flat(Infinity), "x".at(-1), Object.groupBy([1, 2, 3], (n) => (n % 2 ? "odd" : "even")), 2 ** 10, 7 % -3, -7 % 3, 5 / 2 | 0, structuredClone(new Map([[1, { a: 1 }]])));\nlabel: for (const i of [1, 2]) for (const j of [1, 2]) { if (j === 2) continue label; console.log(i, j); }`, ""],
  "several files": [{ "main.js": `const { area } = require("./lib/shapes");\nconst data = require("./data.json");\nconsole.log(area(data.r).toFixed(2), require("./lib"), __filename.endsWith("main.js"), require.main === module);`, "lib/shapes.js": `exports.area = (r) => Math.PI * r ** 2;`, "lib/index.js": `module.exports = "index of lib";`, "data.json": `{"r": 2}` }, ""],
  "import and export": [{ "main.mjs": `import area, { unit as u } from "./shapes.mjs";\nimport * as all from "./shapes.mjs";\nconsole.log(area(3), u, Object.keys(all).sort().join());`, "shapes.mjs": `export default (r) => r * r;\nexport const unit = "cm";` }, ""],
  "TypeScript": [{ "main.ts": `interface Shape { kind: "circle" | "square"; size: number }\ntype Area<T extends Shape> = (s: T) => number;\nconst area: Area<Shape> = (s) => (s.kind === "circle" ? Math.PI * s.size ** 2 : s.size ** 2);\nfunction first<T>(xs: readonly T[]): T | undefined { return xs[0]; }\nconst shapes = [{ kind: "square", size: 2 }] satisfies Shape[];\nconsole.log(area(shapes[0]!), first<number>([4, 5]), (shapes as Shape[]).length);\nabstract class Animal { constructor(public_: string) { this.name = public_; } name: string; abstract sound(): string }\nclass Dog extends Animal { sound() { return this.name + "!"; } }\nconsole.log(new Dog("Rex").sound());` }, ""],
  "ending early": [`console.log("a");\ntry { process.exit(0); } finally { console.log("b"); }`, ""],
  "a caught error": [`try { null.x; } catch (e) { console.log(e instanceof TypeError, e.name); }\nclass Mine extends Error { constructor(m) { super(m); this.name = "Mine"; Error.captureStackTrace(this, Mine); } }\ntry { throw new Mine("no"); } catch (e) { console.log(\`\${e}\`, e.message); }`, ""],
};
describe("the same as in Node", () => {
  test.each(Object.entries(LIKE_NODE))("%s", async (_, [program, input]) => {
    const folder = mkdtempSync(join(tmpdir(), "codedna-"));
    try {
      const files: Files = typeof program === "string" ? { [/^import /m.test(program) ? "main.mjs" : "main.js"]: program } : program;
      for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(folder, path)), { recursive: true });
        writeFileSync(join(folder, path), text);
      }
      const node = execFileSync(process.execPath, ["--no-warnings", join(folder, Object.keys(files)[0])], { input, encoding: "utf8" });
      expect(await one(files, [input])).toEqual({ status: "ok", output: node, detail: "", path: null, line: null });
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }, 30_000);
});

test("questions wait for their answers, as a person at the keyboard would see it", async () => {
  const events = `const rl = require("readline").createInterface({ input: process.stdin, output: process.stdout });\nrl.question("a? ", (a) => rl.question("b? ", (b) => { console.log(+a + +b); rl.close(); }));`;
  const promises = `import * as readline from "node:readline/promises";\nconst rl = readline.createInterface({ input: process.stdin, output: process.stdout });\nconst a = await rl.question("a? ");\nconst b = await rl.question("b? ");\nconsole.log(+a + +b);\nrl.close();`;
  const browser = `const a = Number(prompt("a?")), b = Number(prompt("b?"));\nalert(a + b);`;
  const sync = `const prompt = require("prompt-sync")({ sigint: true });\nconst r = require("readline-sync");\nconsole.log(+prompt("a?") + r.questionInt("b?"));`;
  for (const program of [events, promises, browser, sync]) {
    const [fine, short] = await run({ [/^import/.test(program) ? "main.mjs" : "main.js"]: program }, ["2\n3\n", "2\n"]);
    expect([fine.status, fine.output, short.status], program).toEqual(["ok", "5\n", "more_input"]);
  }
});

test.each<[string, string | Files, Partial<RawCase>]>([
  ["a crash", "console.log(1);\nfunction f(o) {\n  return o.x.y;\n}\nf({});", { status: "error", output: "1\n", detail: "TypeError: cannot read property 'y' of undefined", path: "main.js", line: 3 }],
  ["a mistake in the code", "let a = 1;\nlet b = ;", { status: "error", path: "main.js", line: 2 }],
  ["a mistake in TypeScript", { "main.ts": "let a: number = 1;\nlet b: = 2;" }, { status: "error", detail: "SyntaxError: Unexpected token", path: "main.ts", line: 2 }],
  ["a mistake in another file", { "main.js": 'require("./b")', "b.js": "\n\nundefinedThing()" }, { status: "error", detail: "ReferenceError: undefinedThing is not defined", path: "b.js", line: 3 }],
  ["an error in an async function", "async function main() {\n  await null;\n  throw new Error('late');\n}\nmain();", { status: "error", detail: "Error: late", line: 3 }],
  ["an error in a nameless async function", "const x = 1;\n(async () => {\n  x.y.z;\n})();", { status: "error", line: 3 }],
  ["an error in a timer", "setTimeout(() => { throw new RangeError('no') }, 1000)", { status: "error", detail: "RangeError: no" }],
  ["a file that isn't there", "require('fs').readFileSync('in.txt')", { status: "error", detail: "Error: ENOENT: no such file or directory, open 'in.txt'" }],
  ["no end to a recursion", "const f = (n) => f(n + 1) + 1;\nf(0);", { status: "error", detail: "RangeError: Maximum call stack size exceeded" }],
  ["a package", "const e = require('express')", { status: "unsupported", detail: "express", line: null }],
  ["a web page", "document.getElementById('x').textContent = 1", { status: "unsupported", detail: "a web page" }],
  ["the internet", "fetch('https://example.com')", { status: "unsupported", detail: "the internet" }],
  ["another country's numbers", "(1.5).toLocaleString('de-DE')", { status: "unsupported" }],
  ["a page that only prints", 'document.write("a<br>" + 1)', { status: "ok", output: "a\n1" }],
  ["invisible characters", 'console.log("a\\0b\\ud800")', { status: "ok", output: "a\0b\ud800\n" }],
])("what is said about %s", async (_, program, said) => {
  expect(await one(program)).toMatchObject(said);
});

test("functions are called and answer as Python's do", async () => {
  const code = `function average(a) { return a.reduce((x, y) => x + y, 0) / a.length; }\nconst isEven = (n) => n % 2 === 0;\nfunction sortIt(a) { a.sort((x, y) => x - y); }\nfunction say(x) { console.log(x + 1); }\nfunction count(s) { const m = {}; for (const w of s.split(" ")) m[w] = (m[w] || 0) + 1; return m; }\nfunction same(...x) { return x; }\nasync function slow(x) { await new Promise((r) => setTimeout(r, 1000)); return new Map([[x, new Set([2, 1])]]); }\nconst n = Number(prompt("n?"));`;
  const calls: [string, string, string?][] = [
    ["average([10, 20, 30])", "20"], ["is_even(4)", "True"], ["sortIt([3, 1, 2])", "[1, 2, 3]", "returned nothing"], ["say(1)", "None", "printed instead of returned: 2"],
    ["count('b a b')", "{'a': 1, 'b': 2}"], ["slow('k')", "{'k': {1, 2}}"], ["same()", "[]"],
    [`same(-1.5e3, 0x10, 1_000, "it's", 'a\\n\\'b\\'', None, True, (1,), (2), {'x': [False]}, {3}, {1: 2})`, `[-1500, 16, 1000, "it's", "a\\n'b'", None, True, [1], 2, {'x': [False]}, {3}, {1: 2}]`],
  ];
  const cases = await run(code, calls.map(([call]) => call), "function");
  expect(cases.map((c) => [c.status, c.output, c.detail])).toEqual(calls.map(([, output, detail = ""]) => ["ok", output, detail]));
  expect(await run("const f = 1;", ["nothing(1)", "average(a=[1])"], "function")).toMatchObject([{ status: "missing_function", detail: "nothing" }, { status: "unsupported" }]);
  expect(await run({ "main.mjs": "export default function f(x) { return x * 2 }\nexport const g = (x) => x;" }, ["f(2)", "g('a')"], "function")).toMatchObject([{ output: "4" }, { output: "'a'" }]);
});

test("a program can't reach what is around it, and every test starts afresh", async () => {
  const looks = `console.log(["self", "postMessage", "importScripts", "WebAssembly", "XMLHttpRequest", "Worker", "__host"].filter((n) => typeof globalThis[n] !== "undefined"), Object.keys(globalThis));\nconsole.log((() => { try { return this.constructor.constructor("return typeof postMessage")(); } catch (e) { return String(e); } })());`;
  expect((await one(looks)).output).toBe("[] []\nundefined\n");
  const leaves = `console.log(globalThis.left, [].hacked, Math.random());\nglobalThis.left = 1; Array.prototype.hacked = 1; console.log = null; globalThis.__codedna = null;`;
  const [first, second] = await run(leaves, ["", ""]);
  expect(second).toEqual(first);
  expect(first.output).toMatch(/^undefined undefined 0\.\d+\n$/);
});

test("too much printing and too much memory end the program", async () => {
  const flood = await run(`for (;;) { try { console.log("x".repeat(999)); } catch {} }`, ["", ""]);
  expect(flood.map((c) => [c.status, c.output.length])).toEqual([["output_limit", 64_000]]);
  expect((await run(`const a = []; for (;;) a.push(new Array(1e5).fill(1.5));`, ["", ""])).map((c) => c.status)).toEqual(["memory"]);
}, 60_000);
