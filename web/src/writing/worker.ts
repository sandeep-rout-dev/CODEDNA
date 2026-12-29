/** The grammar checker, Harper, in a worker of its own, so that typing never waits for it. */
import { createBinaryModuleFromUrl, Dialect, type Lint, LocalLinter } from "harper.js";
import { slimBinary } from "harper.js/slimBinary";
import { download } from "../engine/download";
import type { Answer, Asked, English, Issue } from "./types";

const post = self as unknown as { postMessage(answer: Answer): void };
const DIALECTS: Record<English, Dialect> = {
  indian: Dialect.Indian, british: Dialect.British, american: Dialect.American, australian: Dialect.Australian, canadian: Dialect.Canadian,
};

let started: Promise<LocalLinter> | undefined;
async function start(): Promise<LocalLinter> {
  const address = String(slimBinary.url);
  let loaded = 0;
  const bytes = await download("harper.wasm", { address, onProgress: (n) => post.postMessage({ loaded: (loaded += n) }) });
  // Harper fetches its program itself: it gets the copy that is known to be whole.
  const normal = self.fetch;
  self.fetch = async () => new Response(bytes as BodyInit, { headers: { "Content-Type": "application/wasm" } });
  try {
    const linter = new LocalLinter({ binary: createBinaryModuleFromUrl(address, "slim"), dialect: Dialect.Indian });
    await linter.setup();
    await linter.setLintConfig({ ...await linter.getLintConfig(), OxfordComma: false }); // a choice, not a mistake
    return linter;
  } finally {
    self.fetch = normal;
  }
}

let now = "";
async function lint({ text, english, words }: Asked): Promise<{ issues: Issue[]; english: boolean }> {
  started ??= start();
  started.catch(() => (started = undefined)); // so that trying again can work
  const linter = await started;
  const settings = JSON.stringify([english, words]);
  if (now !== settings) {
    await linter.setDialect(DIALECTS[english]);
    await linter.clearWords();
    await linter.importWords(words);
    now = settings;
  }
  const lints = await linter.lint(text, { language: "plaintext" });
  const issues = lints.map((l) => read(l, text)).filter((i) => i !== null);
  for (const l of lints) l.free();
  const names = new Set(issues.filter((i) => i.name).map((i) => i.problem));
  for (const i of issues) if (i.kind === "Spelling" && names.has(i.problem)) i.name = true; // the same word at the start of a sentence
  return { issues: issues.sort((x, y) => x.from - y.from), english: text.trim().split(/\s+/).length < 12 || await linter.isLikelyEnglish(text) };
}

function read(l: Lint, text: string): Issue | null {
  const { start: from, end: to } = l.span();
  const problem = text.slice(from, to);
  if (problem !== l.get_problem_text()) return null; // never mark or change the wrong place
  const kind = l.lint_kind_pretty();
  const instead = [...new Set(l.suggestions().map((s) => {
    const words = s.get_replacement_text();
    return s.kind() === 1 ? "" : s.kind() === 2 ? problem + words : words; // take out, add behind, or put instead
  }))].slice(0, 3);
  const inside = /[\p{L}\p{N},;:'"’”)]\s+["'“‘(]*$/u.test(text.slice(0, from)); // not at the start of a sentence
  return { from, to, problem, kind, message: kind === "Spelling" ? "This word is not in the dictionary." : l.message().replace(/`/g, '"'), instead, name: kind === "Spelling" && inside && /^\p{Lu}/u.test(problem) };
}

let last = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Asked>) => void (last = last.then(async () => {
  try {
    post.postMessage({ id: data.id, ...await lint(data) });
  } catch (error) {
    post.postMessage({ id: data.id, error: String(error) });
  }
}));
