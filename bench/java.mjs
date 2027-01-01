// Do Java programs do the same in the website's runner as with real Java (the JDK on this computer)? Runs programs of our
// own (java_cases.mjs) or public ones from XLCoST in both and lists every line that differs. Public programs that touch
// files, the system or the network are skipped, because real Java runs them without a seal. Nothing of them is kept here.
//   cd web && node --liftoff-only ../bench/java.mjs own
//   cd web && node --liftoff-only ../bench/java.mjs C:/.../xlcost/programs [how many] [part/parts]
// --liftoff-only: Node 26 crashes inside the compiler with its optimiser on. Browsers don't.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { cases } from "./java_cases.mjs";
const { javaCompiler, javaPieces, javaRunner } = await import(`${pathToFileURL(`${process.cwd()}/`).href}scripts/java-runner.mjs`);

const [folder = "own", most = 100, part = "0/1"] = process.argv.slice(2);
const [mine, parts] = part.split("/").map(Number);
const RISKY = /\b(File\w*|Path\w*|Runtime|Process\w*|Socket|URL|ClassLoader|reflect|Unsafe|Robot|Desktop|awt|swing|Random|Date|Calendar|LocalDate|hashCode|System\s*\.\s*(?:getenv|setProperty|load|exit)|Math\s*\.\s*random|currentTimeMillis|nanoTime)\b/;

let programs = cases.map(([name, code, input]) => ({ name, code, input, main: "Main" }));
if (folder !== "own") {
  const codes = new Set();
  for (const pair of readdirSync(folder).filter((p) => p.split("-").includes("Java")))
    for (const file of readdirSync(`${folder}/${pair}/Java`)) {
      const code = readFileSync(`${folder}/${pair}/Java/${file}`, "utf8");
      if (!RISKY.test(code) && /void\s+main/.test(code)) codes.add(code);
    }
  programs = [...codes].slice(0, most * parts).map((code, i) => {
    const before = [...code.slice(0, code.search(/void\s+main/)).matchAll(/class\s+(\w+)/g)];
    return { name: `#${i}`, code, input: "", main: before.at(-1)?.[1] ?? "Main" };
  });
}
programs = programs.filter((_, i) => i % parts === mine);

const work = mkdtempSync(join(tmpdir(), "codedna-java-"));
programs.forEach(({ code, input, main }, i) => {
  mkdirSync(join(work, String(i), "out"), { recursive: true });
  for (const [name, text] of [["main.txt", main], ["in.txt", input], [`${main}.java`, code]]) writeFileSync(join(work, String(i), name), text);
});
execFileSync(process.env.JAVA_HOME ? join(process.env.JAVA_HOME, "bin/java") : "java", ["-Dfile.encoding=UTF-8", new URL("Real.java", import.meta.url).pathname.replace(/^\/(?=\w:)/, ""), work, String(programs.length)], { stdio: "inherit" });

const load = (code) => import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const whole = gunzipSync(Buffer.concat(Object.values(javaPieces())));
let from = whole.indexOf(10) + 1;
const inside = Object.fromEntries(JSON.parse(whole.subarray(0, from)).map(([name, length]) => [name, whole.subarray(from, (from += length))]));
const compile = await (await load(await javaCompiler())).start(inside);
const { start } = await load(await javaRunner());

const count = {};
let lines = 0, wrong = 0;
const add = (kind) => (count[kind] = (count[kind] ?? 0) + 1);
for (const [i, { name, code, input, main }] of programs.entries()) {
  const real = readFileSync(join(work, String(i), "status.txt"), "utf8"), want = readFileSync(join(work, String(i), "out.txt"), "utf8").replaceAll("\r\n", "\n").split("\n");
  if (real === "unusable" || real === "timeout") continue;
  const files = [{ path: `${main}.java`, text: code }];
  const made = await compile({ files, main: `${main}.java` });
  let here = made;
  if (made instanceof Uint8Array) await start(made)(JSON.stringify({ files, tests: [input], outputLimit: 5_000_000 }), (line) => "status" in JSON.parse(line) && (here = JSON.parse(line)));
  const ends = here.status === "more_input" ? "error" : here.status;
  if (ends !== real && ends !== "unsupported") {
    add("another ending");
    console.log(`${name}: here ${here.status} (${here.detail}), real Java ${real}`);
    continue;
  }
  if (!made.length) {
    add(ends === "unsupported" ? "can't be run here" : "neither compiles");
    if (ends === "unsupported") console.log(`${name}: can't be run here: ${here.detail}`);
    continue;
  }
  const got = here.output.split("\n");
  let differ = 0;
  want.forEach((line, k) => {
    lines++;
    if (got[k] === line || got[k]?.includes("\x02")) return;
    wrong++;
    if (differ++ < 2) console.log(`${name} line ${k + 1}\n  here ${JSON.stringify(got[k]?.slice(0, 160))}\n  Java ${JSON.stringify(line.slice(0, 160))}`);
  });
  add(differ || got.length !== want.length ? "different" : got.some((l) => l.includes("\x02")) ? "the same, with Java's own words marked" : "the same");
}
rmSync(work, { recursive: true, force: true });
console.log(count, `${wrong} of ${lines} lines differ`);
process.exit(0);
