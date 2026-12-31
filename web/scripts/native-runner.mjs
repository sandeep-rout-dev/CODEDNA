// Packs what the Code Tester needs for C and C++ (src/tester/native): Clang, without the parts for other
// processors, compressed and cut into pieces, so that a broken download costs only one of them. Used by
// prepare-assets.mjs and by the tests. Packing takes a while, so the result is kept beside the package.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const gen = "node_modules/@yowasp/clang/gen/";
const PIECE = 4 * 1024 * 1024;

const KEEP = new RegExp("^(?:usr/)?(?:include/(?:__std|std|__float|float|limits|inttypes|iso646|tgmath|varargs)[^/]*\\.h" +
  "|include/c\\+\\+/v1/(?!__cxx03).*|include/wasm32-wasip1/.*|lib/.*(?:crt1[^/]*\\.o|lib(?:c\\+\\+|c\\+\\+abi|c|m|setjmp|c-printscan-long-double|clang_rt\\.builtins|wasi-emulated-[^/]*)\\.a))$");

/** The compiler's headers and libraries, without those for other processors. */
function slim(tar) {
  const kept = [];
  for (let from = 0; from + 512 <= tar.length && tar[from]; ) {
    const head = tar.subarray(from, from + 512), text = (a, b) => head.subarray(a, b).toString().replace(/\0.*$/s, "");
    const name = `${text(345, 500) ? `${text(345, 500)}/` : ""}${text(0, 100)}`.replace(/^\.?\//, "");
    const to = from + 512 + Math.ceil((parseInt(text(124, 136), 8) || 0) / 512) * 512;
    if (text(156, 157) === "5" || KEEP.test(name)) kept.push(tar.subarray(from, to));
    from = to;
  }
  return Buffer.concat([...kept, Buffer.alloc(1024)]);
}

/** One file: a line of JSON with the names and lengths, then the files. */
export function clangPieces() {
  const version = JSON.parse(readFileSync(at("node_modules/@yowasp/clang/package.json"), "utf8")).version;
  const folder = at("node_modules/.cache/codedna/"), cache = `${folder}clang-${version}-2.gz`;
  if (!existsSync(cache)) {
    const files = ["llvm.core.wasm", "llvm.core2.wasm", "llvm.core3.wasm", "llvm.core4.wasm"].map((name) => [name, readFileSync(at(gen + name))]);
    files.push(["llvm-resources.tar", slim(readFileSync(at(`${gen}llvm-resources.tar`)))]);
    mkdirSync(folder, { recursive: true });
    writeFileSync(cache, gzipSync(Buffer.concat([Buffer.from(`${JSON.stringify(files.map(([name, bytes]) => [name, bytes.length]))}\n`), ...files.map(([, bytes]) => bytes)]), { level: 9 }));
  }
  const whole = readFileSync(cache);
  return Object.fromEntries(Array.from({ length: Math.ceil(whole.length / PIECE) }, (_, i) => [`clang-${i}.gz`, whole.subarray(i * PIECE, (i + 1) * PIECE)]));
}

async function bundle(input) {
  const made = await rolldown({
    input: at(`src/tester/native/${input}`), platform: "browser", external: /^node:/, logLevel: "silent",
    transform: { define: { "import.meta.url": '"https://sealed.invalid/clang.js"' } }, // it asks for its files by address: see compilerWorker.js
    plugins: [{ name: "support", resolveId: (id) => (id === "virtual:support" ? id : null), load: (id) => (id === "virtual:support" ? `export default ${JSON.stringify(readFileSync(at("src/tester/native/support.c"), "utf8"))}` : null) }],
  });
  const { output } = await made.generate({ format: "esm", minify: true, codeSplitting: false });
  await made.close();
  return output[0].code;
}
export const compilerCode = () => bundle("compiler.js");
export const nativeRunner = () => bundle("runner.js");
