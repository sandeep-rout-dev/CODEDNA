// What the Code Tester needs for Java (src/tester/java), from what java/build.sh has made. Used by prepare-assets.mjs
// and by the tests.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const PIECE = 4 * 1024 * 1024;

/** The compiler and the library in pieces, so that a broken download costs only one of them. */
export function javaPieces() {
  const whole = readFileSync(at("java/built/java.gz"));
  return Object.fromEntries(Array.from({ length: Math.ceil(whole.length / PIECE) }, (_, i) => [`java-${i}.gz`, whole.subarray(i * PIECE, (i + 1) * PIECE)]));
}

async function bundle(input) {
  const made = await rolldown({
    input: at(`src/tester/java/${input}`), platform: "browser", external: /^node:/, logLevel: "silent",
  });
  const { output } = await made.generate({ format: "esm", minify: true, codeSplitting: false });
  await made.close();
  return output[0].code;
}
export const javaCompiler = () => bundle("compiler.js");
export const javaRunner = () => bundle("runner.js");
