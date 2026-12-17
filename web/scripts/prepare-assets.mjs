// Copies the Python runtime, the parsers and the engine into public/vendor, so that the
// site serves everything itself and never asks another address.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";
import { thirdParty } from "./third-party.mjs";

const here = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, here));

const files = {};
for (const name of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"])
  files[name] = read(`node_modules/pyodide/${name}`);
files["web-tree-sitter.wasm"] = read("node_modules/web-tree-sitter/web-tree-sitter.wasm");
for (const name of ["c", "cpp", "java", "javascript", "python"].map((language) => `tree-sitter-${language}`))
  files[`${name}.wasm`] = read(`node_modules/${name}/${name}.wasm`);
const engine = readdirSync(new URL("../engine/codedna/", here)).filter((f) => f.endsWith(".py"));
files["engine.zip"] = zipSync(
  Object.fromEntries(engine.map((f) => [`codedna/${f}`, new Uint8Array(read(`../engine/codedna/${f}`))])),
  { mtime: "2026-01-01" }, // so that the same engine always gives the same zip
);

// Browsers keep these files for good, so the folder is named after what is in them.
const hash = createHash("sha256");
for (const [name, bytes] of Object.entries(files)) hash.update(name).update(bytes);
const version = hash.digest("hex").slice(0, 12);

const out = new URL("public/vendor/", here);
rmSync(out, { recursive: true, force: true });
mkdirSync(new URL(`${version}/`, out), { recursive: true });
for (const [name, bytes] of Object.entries(files)) writeFileSync(new URL(`${version}/${name}`, out), bytes);
writeFileSync(new URL("version.txt", out), version);
writeFileSync(new URL("third-party.txt", out), thirdParty());
