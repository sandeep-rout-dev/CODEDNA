// Do JavaScript programs do the same in the website's runner as in Node? Runs public programs from XLCoST in
// both and lists every difference. Nothing of the programs is kept in this repository.
//   cd web && node ../bench/scripts.mjs C:/.../xlcost/programs [how many]
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { inspect } from "node:util";
import { runInNewContext } from "node:vm";
const here = pathToFileURL(`${process.cwd()}/`).href;
const { scriptRunner, QUICKJS } = await import(`${here}scripts/script-runner.mjs`);
const { start } = await import(`data:text/javascript;base64,${Buffer.from(await scriptRunner()).toString("base64")}`);
const run = await start(readFileSync(QUICKJS));

const [folder, most = 1000] = process.argv.slice(2);
const programs = new Map(); // by text: many are in several pairs
for (const pair of readdirSync(folder).filter((p) => /Javascript/.test(p)))
  for (const file of readdirSync(`${folder}/${pair}/Javascript`)) programs.set(readFileSync(`${folder}/${pair}/Javascript/${file}`, "utf8"), `${pair}/${file}`);

function inNode(code) {
  let output = "";
  const print = (text) => { output += text; if (output.length > 64_000) throw new Error("Too much output"); };
  const page = (...parts) => print(parts.join("").replace(/<br\s*\/?>/gi, "\n"));
  try {
    runInNewContext(code, { console: { log: (...a) => print(`${a.map((x) => (typeof x === "string" ? x : inspect(x))).join(" ")}\n`) }, document: { write: page, writeln: (...p) => (page(...p), print("\n")) } }, { timeout: 5000 });
    return { status: "ok", output };
  } catch (error) {
    return { status: /timed out/.test(error?.message) ? "slow" : "error", output, detail: String(error).split("\n")[0] };
  }
}
const count = { same: 0, "both fail": 0, "too slow in Node": 0, random: 0, different: 0 };
let slowest = 0;
for (const [code, name] of [...programs].slice(0, most)) {
  const node = inNode(code);
  if (node.status === "slow") { count["too slow in Node"]++; continue; }
  if (/Math\s*\.\s*random|new\s+Date/.test(code)) { count.random++; continue; }
  let ours;
  const began = performance.now();
  await run(JSON.stringify({ files: [{ path: "main.js", text: code }], main: "main.js", kind: "program", tests: [""], outputLimit: 64_000 }), (r) => { const m = JSON.parse(r); if ("case" in m) ours = m; });
  slowest = Math.max(slowest, performance.now() - began);
  if (node.status === "ok" && ours.status === "ok" && node.output === ours.output) count.same++;
  else if (node.status === "error" && ours.status !== "ok") count["both fail"]++;
  else {
    count.different++;
    if (count.different <= 15) console.log(`${name}: Node ${node.status} ${JSON.stringify(node.output.slice(0, 90))} ${node.detail ?? ""}\n   here ${ours.status} ${JSON.stringify(ours.output.slice(0, 90))} ${ours.detail}`);
  }
}
console.log(programs.size, "programs:", count, `slowest ${(slowest / 1000).toFixed(1)} s`);
