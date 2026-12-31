// Do C and C++ programs do the same in the website's runner as with a normal compiler (gcc and g++ on this
// computer)? Runs public programs from XLCoST in both and lists every difference. Programs that touch files, the
// system or the network are skipped, because the normal compiler runs them without a seal. Nothing of the programs
// is kept in this repository.
//   cd web && node ../bench/native.mjs C:/.../xlcost/programs C++ [how many] [part/parts]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
const { clangPieces, compilerCode, nativeRunner } = await import(`${pathToFileURL(`${process.cwd()}/`).href}scripts/native-runner.mjs`);

const [folder, language = "C++", most = 100, part = "0/1"] = process.argv.slice(2);
const [mine, parts] = part.split("/").map(Number);
const [ending, native] = language === "C" ? ["c", "gcc"] : ["cpp", "g++"];

const whole = gunzipSync(Buffer.concat(Object.values(clangPieces())));
let from = whole.indexOf(10) + 1;
const inside = Object.fromEntries(JSON.parse(whole.subarray(0, from)).map(([name, length]) => [name, whole.subarray(from, (from += length))]));
globalThis.fetch = async (address) => {
  const bytes = inside[String(address.href ?? address).split("/").at(-1)];
  return new Response(bytes, { headers: { "Content-Type": bytes[0] === 0 ? "application/wasm" : "application/octet-stream", "Content-Length": String(bytes.length) } });
};
const load = (code) => import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const compile = await (await load(await compilerCode())).start();
const { start } = await load(await nativeRunner());

const SAFE = /^(?:iostream|stdio\.h|stdlib\.h|string\.h|string|math\.h|cmath|cstdio|cstdlib|cstring|limits\.h|climits|stdbool\.h|ctype\.h|bits\/stdc\+\+\.h|algorithm|vector|map|set|queue|stack|unordered_map|unordered_set|list|deque|numeric|iomanip|sstream|utility|bitset|array|tuple|functional|assert\.h|cassert|float\.h|limits)$/;
const RISKY = /\b(system|remove|rename|unlink|fopen|freopen|ofstream|ifstream|fstream|exec\w*|spawn\w*|popen|getenv|putenv|asm|__asm\w*|signal|raise|tmpfile|rand|srand|time|clock|gets|filesystem|_\w*(?:exec|spawn|open)\w*)\b/;
const programs = new Set();
for (const pair of readdirSync(folder).filter((p) => p.split("-").includes(language)))
  for (const file of readdirSync(`${folder}/${pair}/${language}`)) {
    const code = readFileSync(`${folder}/${pair}/${language}/${file}`, "utf8");
    if (!RISKY.test(code) && [...code.matchAll(/#\s*include\s*[<"]\s*([^>"]+?)\s*[>"]/g)].every(([, h]) => SAFE.test(h))) programs.add(code);
  }

const count = { same: 0, "neither compiles": 0, "both crash": 0, different: 0, "only here not compiled": 0, "only here compiled": 0, "can't be run here": 0 };
const times = [];
const work = mkdtempSync(join(tmpdir(), "codedna-native-"));
const usual = (bytes) => new TextDecoder().decode(bytes).replaceAll("\r\n", "\n");
for (const code of [...programs].slice(0, most * parts).filter((_, i) => i % parts === mine)) {
  const path = `main.${ending}`;
  writeFileSync(join(work, path), code);
  let there;
  try {
    execFileSync(native, ["-w", ...(ending === "cpp" ? ["-std=gnu++14"] : ["-std=gnu11"]), path, "-o", "a.exe", ...(ending === "c" ? ["-lm"] : [])], { cwd: work, stdio: "pipe", timeout: 60_000 });
    try {
      there = { status: "ok", output: usual(execFileSync(join(work, "a.exe"), { cwd: work, input: "", timeout: 5000, stdio: ["pipe", "pipe", "pipe"] })) };
    } catch (error) {
      // A program may end with a number other than 0 and still be fine. A crash on Windows has a very large one.
      there = error.status !== null && error.status >= 0 && error.status < 0x40000000 ? { status: "ok", output: usual(error.stdout) } : { status: error.status === null ? "slow" : "crash", output: usual(error.stdout ?? new Uint8Array()) };
    }
  } catch (error) {
    there = { status: "not_compiled", detail: /error: .*/.exec(String(error.stderr))?.[0] };
  }
  if (there.status === "slow") continue;
  const began = performance.now();
  const made = await compile({ files: [{ path, text: code }], main: path });
  times.push(performance.now() - began);
  let here = made;
  if (made instanceof Uint8Array) start(made)(JSON.stringify({ files: [{ path, text: code }], tests: [""], outputLimit: 64_000 }), (r) => { const m = JSON.parse(r); if ("case" in m) here = m; });
  const kind = here.status === "unsupported" ? "can't be run here" : here.status === "not_compiled" ? (there.status === "not_compiled" ? "neither compiles" : "only here not compiled")
    : there.status === "not_compiled" ? "only here compiled" : here.status !== "ok" && there.status === "crash" ? "both crash" : here.output === there.output && here.status === "ok" && there.status === "ok" ? "same" : "different";
  count[kind]++;
  if (["different", "only here not compiled", "can't be run here"].includes(kind)) console.log(`${kind}: ${here.detail || JSON.stringify(here.output?.slice(0, 70))} | normal: ${there.status} ${JSON.stringify(there.output?.slice(0, 70))}\n    ${code.replace(/\s+/g, " ").slice(0, 200)}`);
}
rmSync(work, { recursive: true, force: true });
times.sort((a, b) => a - b);
console.log(language, part, programs.size, "programs, counts:", JSON.stringify(count), `compiling: median ${(times[times.length >> 1] / 1000).toFixed(1)} s, slowest ${(times.at(-1) / 1000).toFixed(1)} s`);
