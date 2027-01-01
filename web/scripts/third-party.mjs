// The "Software used" page: the list in THIRD_PARTY.md, then every licence in full.
import { readFileSync } from "node:fs";

const here = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, here), "utf8").replaceAll("\r\n", "\n").trim();

// Pyodide's package has no licence files, so the texts for it and for what is built into it are kept here.
const INSIDE_PYODIDE = {
  "Python, with expat, libffi, libmpdec, mimalloc, zlib and others": "python",
  Emscripten: "emscripten", "musl libc": "musl", bzip2: "bzip2", Zstandard: "zstandard",
};

const INSIDE_CLANG = { "LLVM, with Clang, LLD, libc++ and compiler-rt": "llvm", "wasi-libc, which contains musl": "wasi-libc" };

const INSIDE_JAVA = { "OpenJDK 25: the compiler, and the code for numbers and maths": "openjdk", "TeaVM, teavm-javac and HPPC": "teavm", ASM: "asm", ThreeTenBP: "threetenbp" };

/** A package's licence file: LICENSE, or LICENSE.md where that is what it ships. */
export function licenseFile(name) {
  if (name === "pyodide") return "licenses/pyodide.txt";
  if (name === "@yowasp/clang") return "licenses/yowasp-clang.txt";
  for (const file of ["LICENSE", "LICENSE.md", "LICENSE.txt"])
    try {
      readFileSync(new URL(`node_modules/${name}/${file}`, here));
      return `node_modules/${name}/${file}`;
    } catch {
      // try the next name
    }
  throw new Error(`No licence file for ${name}`);
}

export function thirdParty() {
  const list = read("THIRD_PARTY.md");
  const part = (title, text) => `${"=".repeat(80)}\n${title}\n${"=".repeat(80)}\n\n${text}\n`;
  const parts = [list, ""];
  for (const [, name, version] of list.matchAll(/^\| ([@a-z0-9/._-]+) \| ([\d.]+(?:-[\w.-]+)?) \|/gm)) {
    const installed = JSON.parse(read(`node_modules/${name}/package.json`)).version;
    if (installed !== version) throw new Error(`THIRD_PARTY.md lists ${name} ${version}, but ${installed} is installed`);
    parts.push(part(`${name} ${version}`, read(licenseFile(name))));
  }
  for (const [name, file] of Object.entries(INSIDE_PYODIDE))
    parts.push(part(`Inside pyodide: ${name}`, read(`licenses/${file}.txt`)));
  for (const [name, file] of Object.entries(INSIDE_CLANG))
    parts.push(part(`Inside @yowasp/clang: ${name}`, read(`licenses/${file}.txt`)));
  for (const [name, file] of Object.entries(INSIDE_JAVA))
    parts.push(part(`Inside the Java compiler and library: ${name}`, read(`licenses/${file}.txt`)));
  return parts.join("\n");
}
