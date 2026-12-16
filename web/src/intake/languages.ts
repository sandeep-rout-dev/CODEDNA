/** File endings the engine understands; a test keeps this equal to engine/codedna/parsing.py. */
export const EXTENSIONS: Record<string, string> = {
  c: "c", h: "cpp", cc: "cpp", cpp: "cpp", cxx: "cpp", hh: "cpp", hpp: "cpp",
  java: "java", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
  py: "python",
};

const LABELS: Record<string, string> = {
  c: "C", cpp: "C++", java: "Java", javascript: "JavaScript", python: "Python",
};

const ending = (path: string) => /[^/]\.([^./]+)$/.exec(path)?.[1].toLowerCase() ?? "";

export const isSource = (path: string) => Object.hasOwn(EXTENSIONS, ending(path));
export const isZip = (path: string) => ending(path) === "zip";
/** "Java", "C++", ... for a source file's path. */
export const languageOf = (path: string) => LABELS[EXTENSIONS[ending(path)]];
