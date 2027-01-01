// Runs one request as the website does, for the languages that `python sandbox.py` doesn't take: JavaScript,
// TypeScript, C, C++ and Java (then with node --liftoff-only, because of a bug in Node 26). The request comes from standard input and each report is a line. Used by build_sample.py.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { clangPieces, compilerCode, nativeRunner } from "./native-runner.mjs";
import { javaCompiler, javaPieces, javaRunner } from "./java-runner.mjs";
import { QUICKJS, scriptRunner } from "./script-runner.mjs";

const load = (code) => import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const request = readFileSync(0, "utf8");
const { files, main, tests } = JSON.parse(request);
const report = (line) => console.log(line);

if (/\.[cm]?[jt]sx?$/.test(main)) await (await (await load(await scriptRunner())).start(readFileSync(QUICKJS)))(request, report);
else {
  const java = /\.java$/i.test(main);
  const whole = gunzipSync(Buffer.concat(Object.values(java ? javaPieces() : clangPieces())));
  let from = whole.indexOf(10) + 1;
  const inside = Object.fromEntries(JSON.parse(whole.subarray(0, from)).map(([name, length]) => [name, whole.subarray(from, (from += length))]));
  if (!java) globalThis.fetch = async (address) => {
    const name = String(address.href ?? address).split("/").at(-1);
    return new Response(inside[name], { headers: { "Content-Type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream", "Content-Length": String(inside[name].length) } });
  };
  const made = await (await (await load(await (java ? javaCompiler : compilerCode)())).start(inside))({ files, main });
  if (made instanceof Uint8Array) await (await load(await (java ? javaRunner : nativeRunner)())).start(made)(request, report);
  else tests.forEach((_, i) => report(JSON.stringify({ case: i, output: "", ...made })));
  process.exit(0);
}
