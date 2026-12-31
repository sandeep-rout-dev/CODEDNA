// Puts the runner for JavaScript and TypeScript (src/tester/script) into one file, because the sealed
// area can load nothing by itself. Used by prepare-assets.mjs and by the tests.
import { fileURLToPath } from "node:url";
import { rolldown } from "rolldown";

const at = (path) => fileURLToPath(new URL(`../src/tester/script/${path}`, import.meta.url));
async function bundle(input, format, plugins = [], platform = "browser") {
  const made = await rolldown({ input: at(input), platform, plugins, logLevel: "silent" });
  const { output } = await made.generate({ format, minify: true, codeSplitting: false });
  await made.close();
  return output[0].code;
}
export async function scriptRunner() {
  const world = await bundle("world.js", "iife");
  return bundle("host.js", "esm", [{
    name: "world", resolveId: (id) => (id === "virtual:world" ? id : null),
    load: (id) => (id === "virtual:world" ? `export default ${JSON.stringify(world)}` : null),
  }]);
}
export const QUICKJS = fileURLToPath(new URL("../node_modules/@jitl/quickjs-wasmfile-release-sync/dist/emscripten-module.wasm", import.meta.url));
