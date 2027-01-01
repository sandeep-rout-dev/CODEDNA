/** File endings the engine understands; a test keeps this equal to engine/codedna/parsing.py. */
export const EXTENSIONS: Record<string, string> = {
  c: "c", h: "cpp", cc: "cpp", cpp: "cpp", cxx: "cpp", hh: "cpp", hpp: "cpp",
  java: "java", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
  py: "python",
  ts: "typescript", mts: "typescript", cts: "typescript", tsx: "tsx", cs: "csharp", go: "go", php: "php", kt: "kotlin", kts: "kotlin",
};

const LABELS: Record<string, string> = {
  c: "C", cpp: "C++", java: "Java", javascript: "JavaScript", python: "Python",
  typescript: "TypeScript", tsx: "TypeScript", csharp: "C#", go: "Go", php: "PHP", kotlin: "Kotlin",
};

const ending = (path: string) => /[^/]\.([^./]+)$/.exec(path)?.[1].toLowerCase() ?? "";

export const isSource = (path: string) => Object.hasOwn(EXTENSIONS, ending(path));
export const isZip = (path: string) => ending(path) === "zip";
/** "Java", "C++", ... for a source file's path. */
export const languageOf = (path: string) => LABELS[EXTENSIONS[ending(path)]];
/** What runs a language in the Code Tester; the others can be compared but not run. */
export type Runner = "python" | "script" | "native" | "java";
export const runnerOf = (path: string): Runner | undefined => {
  const language = EXTENSIONS[ending(path)];
  return language === "python" || language === "java" ? language : ["javascript", "typescript", "tsx"].includes(language) ? "script"
    : language === "c" || (language === "cpp" && !/\.h(h|pp)?$/i.test(path)) ? "native" : undefined;
};
export const RUNS = "Python, JavaScript, TypeScript, Java, C and C++";
/** For a file picker. */
export const ACCEPT = Object.keys(EXTENSIONS).map((e) => `.${e}`).join();
/** For sentences: "C, C++, ... and Kotlin". */
export const languageList = (word: "and" | "or") => `C, C++, C#, Java, JavaScript, TypeScript, Python, Go, PHP ${word} Kotlin`;

/** The languages of the files in a request to the engine, which is JSON. Inside a file's text the quotes are escaped, so only real paths match. */
export function languagesIn(request: string): Set<string> {
  const found = new Set<string>();
  for (const [, path] of request.matchAll(/"path":"((?:[^"\\]|\\.)*)"/g)) if (isSource(path)) found.add(EXTENSIONS[ending(path)]);
  return found;
}
