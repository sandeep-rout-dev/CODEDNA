// Copies the Python runtime, the parsers and the engine into public/vendor, so that the
// site serves everything itself and never asks another address.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { zipSync } from "fflate";
import { thirdParty } from "./third-party.mjs";

const here = new URL("..", import.meta.url);
const out = new URL("public/vendor/", here);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const PYODIDE = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip",
                 "pyodide-lock.json"];
for (const name of PYODIDE) copyFileSync(new URL(`node_modules/pyodide/${name}`, here), new URL(name, out));
copyFileSync(new URL("node_modules/web-tree-sitter/web-tree-sitter.wasm", here),
             new URL("web-tree-sitter.wasm", out));
for (const language of ["c", "cpp", "java", "javascript", "python"]) {
  const name = `tree-sitter-${language}`;
  copyFileSync(new URL(`node_modules/${name}/${name}.wasm`, here), new URL(`${name}.wasm`, out));
}

writeFileSync(new URL("third-party.txt", out), thirdParty());

const engine = new URL("../engine/codedna/", here);
const files = Object.fromEntries(
  readdirSync(engine).filter((f) => f.endsWith(".py"))
    .map((f) => [`codedna/${f}`, new Uint8Array(readFileSync(new URL(f, engine)))]),
);
writeFileSync(new URL("engine.zip", out), zipSync(files));
