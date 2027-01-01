// The last step of build.sh: puts what it made into built/, as the website takes it.    node --liftoff-only finish.mjs <work folder>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const work = process.argv[2], built = new URL("built/", import.meta.url);
mkdirSync(built, { recursive: true });
const from = (name) => readFileSync(`${work}/${name}`);

// One file: a line of JSON with the names and lengths, then the files. See src/tester/compilerWorker.js.
const files = ["compiler.wasm", "sdk.bin", "runtime.bin", "gaps.json"].map((name) => [name, from(name)]);
writeFileSync(new URL("java.gz", built), gzipSync(Buffer.concat([Buffer.from(`${JSON.stringify(files.map(([n, b]) => [n, b.length]))}\n`), ...files.map(([, b]) => b)]), { level: 9 }));

// The sealed area forbids making code from text, and TeaVM's loader does that for about 200 small functions. So they are
// collected here, while some programs are compiled and run, and written down as ordinary code.
// It also reads the browser's stack trace for each Java exception. In the sealed area that holds the whole code again and
// again, because the code is its own address there, and takes seconds. Nothing shows it, so it isn't read.
const STACK = '(new Error).stack??""';
const original = String(from("runtime.js"));
const loader = original.replaceAll("new Function(", "new Made(").replace(STACK, '""');
if (!original.includes("new Function(") || original.split(STACK).length !== 2) throw new Error("TeaVM's loader changed; see finish.mjs");
const seen = new Map();
globalThis.Made = function (...parts) {
  const body = parts.at(-1).replaceAll("new Function(", "new Made("), names = parts.slice(0, -1);
  seen.set(JSON.stringify(parts), `function (${names.join(", ")}) {${body}\n}`);
  return new Function(...names, body);
};
const { load } = await import(`data:text/javascript;base64,${Buffer.from(loader).toString("base64")}`);
const java = (await load(new Uint8Array(from("compiler.wasm")))).exports.createCompiler();
java.setSdk(new Int8Array(from("sdk.bin")));
java.setTeaVMClasslib(new Int8Array(from("runtime.bin")));
let quiet = false;
java.onDiagnostic((d) => d.severity === "error" && !quiet && console.error(d.message));
const leave = process.exit;
process.exit = () => {}; // the third sample ends itself, and in Node the loader passes that on
const SAMPLES = [
  `System.out.println("hello");`,
  `Scanner in = new Scanner(System.in); while (in.hasNext()) System.out.printf("%5.2f %s%n", in.nextDouble(), List.of(1)); System.out.println(Math.random() + new Random().nextInt());`,
  `Thread t = new Thread(() -> System.out.println(LocalDateTime.now())); t.start(); t.join(); Thread.sleep(5); synchronized (t) { t.wait(3); } System.out.println(new Date() + " " + System.nanoTime() + ZonedDateTime.now() + Locale.getDefault() + Calendar.getInstance()); try { Object o = 1; System.out.println((String) o); } catch (ClassCastException e) { e.printStackTrace(); } System.err.println("x"); System.exit(2);`,
];
for (const sample of SAMPLES) {
  java.clearSourceFiles();
  java.clearOutputFiles();
  java.addSourceFile("Main.java", `import java.util.*; import java.time.*; public class Main { public static void main(String[] a) throws Exception { ${sample} } }`);
  if (!java.compile() || !java.detectMainClasses().length || !(await java.generateWebAssembly({ outputName: "app", mainClass: "Main", strictMode: true, assertionsRemoved: true }))) throw new Error("A sample could not be compiled");
  const program = java.getWebAssemblyOutputFile("app.wasm");
  const made = await load(new Uint8Array(program.buffer, program.byteOffset, program.byteLength), { onExit() {}, installImports: (to) => void (to.teavmConsole.putcharStdout = to.teavmConsole.putcharStderr = () => {}) });
  await Promise.resolve(made.exports.main([""])).catch(() => {});
  await new Promise((go) => setTimeout(go, 300));
}
quiet = true;
java.clearSourceFiles();
java.onDiagnostic((d) => [d.severity, d.fileName, d.lineNumber, d.message, d.type]);
java.addSourceFile("Main.java", "public class Main { int x = y; }");
if (java.compile()) throw new Error("A mistake was not seen");
writeFileSync(new URL("runtime.js", built), `// Made by finish.mjs: TeaVM's loader (Apache License 2.0), with the small functions that it would make from text.
const KNOWN = {
${[...seen].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, code]) => `${JSON.stringify(key)}: ${code}`).join(",\n")}
};
function Made(...parts) {
  const known = KNOWN[JSON.stringify(parts)];
  // This one has the name of the program's own class in it.
  if (!known && parts.length === 2 && parts[0] === "constructor" && /^return function [\\w$]+\\(marker, javaObject\\) \\{\\s*return constructor\\.call\\(this, marker, javaObject\\);\\s*\\}\\s*$/.test(parts[1]))
    return (constructor) => function (marker, javaObject) { return constructor.call(this, marker, javaObject); };
  const name = parts.length === 1 && /^return ([A-Za-z_$][\\w$]*);$/.exec(parts[0])?.[1];
  if (!known && name) return () => globalThis[name];
  if (!known) throw new Error("NOT IN TABLE");
  return known;
}
${loader}
`);
console.log(`built: java.gz and a loader with ${seen.size} functions`);
leave(0);
