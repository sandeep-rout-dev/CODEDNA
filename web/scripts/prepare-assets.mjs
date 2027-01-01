// Copies the Python runtime, the parsers and the engine into public/vendor, so that the
// site serves everything itself and never asks another address.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";
import { clangPieces, compilerCode, nativeRunner } from "./native-runner.mjs";
import { javaCompiler, javaPieces, javaRunner } from "./java-runner.mjs";
import { QUICKJS, scriptRunner } from "./script-runner.mjs";
import { thirdParty } from "./third-party.mjs";

const here = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, here));

const files = {};
for (const name of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"])
  files[name] = read(`node_modules/pyodide/${name}`);
files["web-tree-sitter.wasm"] = read("node_modules/web-tree-sitter/web-tree-sitter.wasm");
for (const name of ["c", "cpp", "java", "javascript", "python"].map((language) => `tree-sitter-${language}`))
  files[`${name}.wasm`] = read(`node_modules/${name}/${name}.wasm`);
// The newer languages. A worker asks for one of these only when a file needs it: see src/engine/worker.ts.
const NEWER = {
  typescript: "tree-sitter-typescript/tree-sitter-typescript", tsx: "tree-sitter-typescript/tree-sitter-tsx",
  csharp: "tree-sitter-c-sharp/tree-sitter-c_sharp", go: "tree-sitter-go/tree-sitter-go", php: "tree-sitter-php/tree-sitter-php",
  kotlin: "@tree-sitter-grammars/tree-sitter-kotlin/tree-sitter-kotlin",
};
for (const [language, file] of Object.entries(NEWER))
  files[`tree-sitter-${language}.wasm`] = read(`node_modules/${file}.wasm`);
const engine = readdirSync(new URL("../engine/codedna/", here)).filter((f) => f.endsWith(".py"));
files["engine.zip"] = zipSync(
  Object.fromEntries(engine.map((f) => [`codedna/${f}`, new Uint8Array(read(`../engine/codedna/${f}`))])),
  { mtime: "2026-01-01" }, // so that the same engine always gives the same zip
);

// The sealed area for students' programs (src/tester): its page, its driver, and Python's
// loader with a lower memory limit, so that one program can't take all the computer has.
files["runner.html"] = read("src/tester/runner.html");
files["sandbox.py"] = read("../engine/codedna/sandbox.py");
const heap = "getHeapMax=()=>4294901760";
const loader = String(files["pyodide.asm.mjs"]);
if (loader.split(heap).length !== 2) throw new Error("Pyodide changed how it limits memory; see prepare-assets.mjs");
files["script-runner.mjs"] = Buffer.from(await scriptRunner());
files["quickjs.wasm"] = readFileSync(QUICKJS);
// C and C++: about 25 MB, asked for only when a class that has such programs is run.
Object.assign(files, clangPieces());
files["compiler.mjs"] = Buffer.from(await compilerCode());
files["native-runner.mjs"] = Buffer.from(await nativeRunner());
// Java: about 5 MB, in the same way. It was built by java/build.sh, because that needs a JDK.
Object.assign(files, javaPieces());
files["java-compiler.mjs"] = Buffer.from(await javaCompiler());
files["java-runner.mjs"] = Buffer.from(await javaRunner());
files["pyodide.sealed.mjs"] = Buffer.from(loader.replace(heap, `getHeapMax=()=>${512 * 1024 * 1024}`));

// Browsers keep these files for good, so the folder is named after what is in them.
const hash = createHash("sha256");
for (const [name, bytes] of Object.entries(files)) hash.update(name).update(bytes);
const version = hash.digest("hex").slice(0, 12);

const out = new URL("public/vendor/", here);
rmSync(out, { recursive: true, force: true });
mkdirSync(new URL(`${version}/`, out), { recursive: true });
for (const [name, bytes] of Object.entries(files)) writeFileSync(new URL(`${version}/${name}`, out), bytes);
writeFileSync(new URL("version.txt", out), version);
// The grammar checker is in the list as well, although Vite publishes it.
// So that the site can tell a whole file from one that was cut short: see src/engine/download.ts.
writeFileSync(new URL("sizes.json", out), JSON.stringify(Object.fromEntries([...Object.entries(files).map(([name, bytes]) => [name, bytes.length]),
  ["harper.wasm", read("node_modules/harper.js/dist/harper_wasm_slim_bg.wasm").length]])));
writeFileSync(new URL("third-party.txt", out), thirdParty());
