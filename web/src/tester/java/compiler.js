/**
 * Compiles a student's Java with Java's own compiler, and then to WebAssembly with TeaVM, inside the sealed area. It
 * only reads the program and never runs it, so one compiler serves many students. Answers with the program as bytes,
 * or with why there is none. The files come from web/java, which says how they are made.
 */
import { load } from "../../../java/built/runtime.js";

const START = "CodeDnaStart";
const text = (bytes) => new TextDecoder().decode(bytes);
const signed = (bytes) => new Int8Array(new Uint8Array(bytes).buffer);

/** The code without comments and without what is between quotes; every line stays where it is. */
export function bare(code) {
  return code.replace(/"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, (m) => m.replace(/[^\n]/g, " "));
}
const packageOf = (code) => /^\s*package\s+([\w.\s]+?)\s*;/m.exec(code)?.[1].replace(/\s+/g, "") ?? "";

/** The types that a file declares at its top level, the public one first. */
export function typesOf(code) {
  const found = [];
  let depth = 0;
  for (const m of code.matchAll(/[{}]|\b(public\s+)?(?:(?:abstract|final|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record|@interface)\s+([A-Za-z_$][\w$]*)/g)) {
    if (m[0] === "{") depth++;
    else if (m[0] === "}") depth--;
    else if (depth === 0) m[1] ? found.unshift(m[2]) : found.push(m[2]);
  }
  return found;
}

/** The chosen file and every file that it needs, so that an old version beside it does no harm. */
export function needed(files, main) {
  const all = files.filter((f) => /\.java$/i.test(f.path)).map((f) => ({ ...f, bare: bare(f.text) })).map((f) => ({ ...f, types: typesOf(f.bare), package: packageOf(f.bare) }));
  const first = all.find((f) => f.path === main);
  const chosen = new Set(first ? [first] : []);
  const has = new Set(first?.types.map((t) => `${first.package}.${t}`));
  for (const file of chosen) {
    const words = new Set(file.bare.match(/[A-Za-z_$][\w$]*/g));
    for (const other of all) {
      const names = other.types.map((t) => `${other.package}.${t}`);
      if (chosen.has(other) || !other.types.some((t) => words.has(t)) || names.some((n) => has.has(n))) continue;
      names.forEach((n) => has.add(n));
      chosen.add(other);
    }
  }
  return [...chosen];
}

const cant = (what) => ({ status: "unsupported", detail: what.slice(0, 500), path: null, line: null });
/** From elsewhere, so that a missing one says nothing about the program. */
const PLAIN = (name) => name.replace(/<.*>/s, "").trim();

/** What the library here lacks and real Java has, if that is what the compiler complains about. */
export function gap(message, gaps, files) {
  const packages = ` ${gaps.packages} `, classes = gaps.classes.split(" ");
  const lacks = (type, member) => ` ${gaps.members[type] ?? ""} `.includes(` ${member} `);
  const missing = /^package ([\w.]+) does not exist/.exec(message)?.[1];
  if (missing) {
    if (packages.includes(` ${missing} `) || classes.some((c) => c === missing || c.startsWith(`${missing}.`))) return missing;
    const own = files.map((f) => f.package).filter(Boolean).map((p) => p.split(".")[0]);
    // A library such as JUnit. A package of the student's own that wasn't handed in is a mistake.
    return missing.includes(".") && !/^javax?\./.test(missing) && !own.includes(missing.split(".")[0]) ? missing : null;
  }
  const symbol = /^cannot find symbol\s+symbol:\s*(class|interface|method|variable|constructor)\s+([\w$.]+)/.exec(message);
  if (symbol) {
    const [, kind, name] = symbol;
    if (kind === "class" || kind === "interface" || kind === "variable") {
      const found = classes.find((c) => c.endsWith(`.${name}`));
      const code = files.map((f) => f.bare).join("\n");
      if (found && (found.startsWith("java.lang.") || new RegExp(`import\\s+(?:static\\s+)?${found.replace(/\.[^.]+$/, "").replaceAll(".", "\\.")}\\.`).test(code))) return found;
      const pack = [...code.matchAll(/import\s+(?:static\s+)?([\w.]+)\.(?:\*|\w+)\s*;/g)].map((m) => m[1]).find((p) => packages.includes(` ${p} `));
      if (pack) return pack;
    }
    const place = PLAIN(/location:\s*(?:variable [\w$]+ of type|class|interface|enum)\s+([\s\S]+)$/.exec(message)?.[1] ?? "");
    if (lacks(place, name)) return `${place}.${name}`;
    // A class of the student's own that extends one of Java's
    const parents = files.flatMap((f) => [...f.bare.matchAll(/\b(?:extends|implements)\s+([\w.]+)/g)].map((m) => m[1]));
    const parent = Object.keys(gaps.members).find((c) => parents.some((p) => c.endsWith(`.${p}`)) && lacks(c, name) && !place.startsWith("java."));
    return parent ? `${parent}.${name}` : null;
  }
  const call = /^(?:method|constructor) ([\w$]+) in (?:class|interface|enum|record) ([\w.$<>,? ]+?) cannot be applied/.exec(message) ?? /^no suitable (?:method|constructor) found for ([\w$]+)[\s\S]*?(?:method|constructor) ([\w.]+?)(?:\.<[^>]*>)?\.\1\(/.exec(message);
  if (call) {
    const type = PLAIN(call[2]);
    if (lacks(type, call[1])) return `${type}.${call[1]}`;
    if (type.endsWith(`.${call[1]}`) && lacks(type, "new")) return `new ${type}`;
    const made = Object.keys(gaps.members).find((c) => c.endsWith(`.${call[1]}`) && lacks(c, "new"));
    if (made && !files.some((f) => f.types.includes(call[1]))) return `new ${made}`;
  }
  return null;
}

export async function start(inside) {
  const gaps = JSON.parse(text(inside["gaps.json"]));
  const java = (await load(new Uint8Array(inside["compiler.wasm"]))).exports.createCompiler();
  java.setSdk(signed(inside["sdk.bin"]));
  java.setTeaVMClasslib(signed(inside["runtime.bin"]));
  let said = [];
  java.onDiagnostic((d) => d.severity === "error" && said.push(d));

  return async ({ files, main }) => {
    const chosen = needed(files, main);
    // Java wants a file to have its public type's name, but an upload may have changed the file's.
    const paths = new Map();
    for (const f of chosen) paths.set(`${f.package ? `${f.package.replaceAll(".", "/")}/` : ""}${f.types[0] ?? "Main"}.java`, f);
    const compile = (extra = {}) => {
      said = [];
      java.clearSourceFiles();
      java.clearOutputFiles();
      for (const [path, f] of paths) java.addSourceFile(path, f.text.replace(/^\uFEFF/, ""));
      for (const [path, code] of Object.entries(extra)) java.addSourceFile(path, code);
      return java.compile();
    };
    if (!compile()) {
      const messages = said.map((d) => ({ path: d.fileName?.replace(/^\//, ""), line: d.lineNumber, text: String(d.message).trim() }));
      for (const m of messages) {
        const lack = gap(m.text, gaps, chosen);
        if (lack) return cant(lack);
      }
      const first = messages.find((m) => paths.has(m.path)) ?? messages[0];
      const detail = (first?.text ?? "The compiler stopped").replace(/\s+/g, " ").replace(/^cannot find symbol symbol: /, "cannot find ").replace(/ location: class \S+$/, "");
      return { status: "not_compiled", detail: detail.slice(0, 500), path: paths.get(first?.path)?.path ?? null, line: first?.line > 0 ? first.line : null };
    }

    const file = chosen.find((f) => f.path === main);
    const before = file.package ? `${file.package}.` : "";
    const starts = [...java.detectMainClasses()].map((c) => c.replaceAll("/", ".")).filter((c) => c.startsWith(before) && file.types.includes(c.slice(before.length).split("$")[0]));
    const name = file.types.map((t) => before + t).find((t) => starts.includes(t)) ?? starts[0];
    if (!name) {
      if (/\bvoid\s+main\s*\(/.test(file.bare)) return cant("a main method without `public static` and `String[]`, which is new in Java 25");
      return { status: "not_compiled", detail: "there is no main method", path: null, line: null };
    }
    const call = name.slice(before.length).replaceAll("$", ".");
    if (!compile({ [`${file.package ? `${file.package.replaceAll(".", "/")}/` : ""}${START}.java`]: `${file.package ? `package ${file.package};` : ""}
public class ${START} {
  public static void main(String[] given) {
    java.lang.CodeDna.give(given[0]);
    try { ${call}.main(new String[0]); } catch (Throwable error) { java.lang.CodeDna.crashed(error); }
    java.lang.CodeDna.ended();
  }
}
` })) return cant("a class or a main method that is private");
    said = [];
    const made = await java.generateWebAssembly({ outputName: "app", mainClass: before + START, strictMode: true, assertionsRemoved: true });
    const program = java.getWebAssemblyOutputFile("app.wasm");
    if (made && program) return new Uint8Array(program.buffer, program.byteOffset, program.byteLength).slice();
    // Java's own compiler took it, so only something that is missing here can be wrong.
    const lack = /(?:Method|Class|Field) ([\w.$]+)/.exec(said[0]?.message ?? "")?.[1];
    return cant(lack ?? "something that the compiler here doesn't have");
  };
}
