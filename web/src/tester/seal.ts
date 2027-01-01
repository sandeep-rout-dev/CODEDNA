/**
 * The sealed area: a new Python, a new JavaScript engine or a new worker for one student's program. The compilers
 * have a sealed area as well; they only read programs, so one serves a whole class.
 *
 * The program runs in a worker inside a hidden frame that the browser treats as another
 * website, with every connection turned off (see runner.html and vercel.json). Whatever
 * comes out is untrusted: it is checked and copied here, and shown only as text.
 */
import { download } from "../engine/download";
import type { Runner } from "../intake/languages";
import compiler from "./compilerWorker.js?raw";
import native from "./nativeWorker.js?raw";
import script from "./scriptWorker.js?raw";
import python from "./sealedWorker.js?raw";
import type { CaseStatus, RawCase } from "./types";

export type SealMessage = { start: number } | ({ case: number } & RawCase) | { finished: true };

export const MAX_OUTPUT = 64_000;
const MAX_MESSAGES = 300; // 100 tests send about 200; runner.html has the same limits
const MAX_TEXT = 512_000; // 64,000 characters of output take at most 384,000 in JSON
const MAX_STARTING = 60_000; // milliseconds
// A frame that doesn't speak was blocked, often by an extension. The page is small, so this is soon.
const AFTER_LOAD = 5_000;
const MAX_SILENT = 10_000;
const FROM_DRIVER = new Set<unknown>([
  "ok", "error", "more_input", "output_limit", "memory", "missing_module", "missing_function", "unsupported", "not_compiled",
] satisfies CaseStatus[]);
const STOPPED = new Set<CaseStatus>(["output_limit", "memory"]); // the driver doesn't go on after these

/** What turns a program into one that can run, for the languages that need it. */
export type CompilerKind = "compiler" | "javac";
export const COMPILER: Partial<Record<Runner, CompilerKind>> = { native: "compiler", java: "javac" };
type Kind = Runner | CompilerKind;
const isCompiler = (kind: Kind) => kind === "compiler" || kind === "javac";
const pieces = (of: RegExp) => Object.keys(__SIZES__).filter((n) => of.test(n));
const RUNNERS: Record<Kind, { label: string; worker: string; files: string[] }> = {
  python: { label: "Python", worker: python, files: [
    "pyodide.mjs", "pyodide.sealed.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json", "sandbox.py",
  ] },
  script: { label: "JavaScript", worker: script, files: ["script-runner.mjs", "quickjs.wasm"] },
  native: { label: "C and C++", worker: native, files: ["native-runner.mjs"] },
  compiler: { label: "The compiler for C and C++", worker: compiler, files: ["compiler.mjs", ...pieces(/^clang-\d+\.gz$/)] },
  java: { label: "Java", worker: native, files: ["java-runner.mjs"] },
  javac: { label: "The compiler for Java", worker: compiler, files: ["java-compiler.mjs", ...pieces(/^java-\d+\.gz$/)] },
};
/** How much a compiler's download is, in bytes. */
export const bytesOf = (kind: CompilerKind) => RUNNERS[kind].files.reduce((sum, name) => sum + (__SIZES__[name] ?? 0), 0);
export const labelOf = (runner: Kind) => RUNNERS[runner].label;
const kept: Partial<Record<Kind, Promise<Record<string, Uint8Array>>>> = {};

/** A runner's files, downloaded once by the page, because the sealed area can't. */
export function filesOf(runner: Kind, onProgress: (bytes: number) => void = () => {}) {
  const loading = (kept[runner] ??= Promise.all(
    RUNNERS[runner].files.map(async (name) => [name, await download(name, { onProgress })] as const),
  ).then(Object.fromEntries));
  loading.catch(() => delete kept[runner]); // so that trying again can work
  return loading;
}

/** Text to keep: cut, and without halves of characters, which can't be saved or sent on. */
const clean = (text: string, most: number) => text.slice(0, most).replace(/\p{Surrogate}/gu, "�");

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** A checked copy of a test's result, or null if it isn't one. */
function readCase(m: Record<string, unknown>): RawCase | null {
  const { status, output, detail, path, line } = m;
  if (!FROM_DRIVER.has(status) || typeof output !== "string" || typeof detail !== "string") return null;
  if (path !== null && typeof path !== "string") return null;
  if (line !== null && !(Number.isSafeInteger(line) && (line as number) > 0)) return null;
  return {
    status: status as CaseStatus,
    output: clean(output, MAX_OUTPUT),
    detail: clean(detail, 500),
    path: path === null ? null : clean(path, 500),
    line: line as number | null,
  };
}

export class Seal {
  private readonly frame = document.createElement("iframe");
  private done: ((error?: Error) => void) | null = null; // ends what is being waited for
  private hear: (message: unknown) => void = () => {};
  private ended = false;

  private constructor() {
    this.frame.setAttribute("sandbox", "allow-scripts");
    this.frame.title = "Sealed area";
    this.frame.hidden = true;
    this.frame.src = `/vendor/${__VENDOR__}/runner.html`;
    addEventListener("message", this.listen);
    document.body.append(this.frame);
  }

  /** A new sealed Python or JavaScript engine, ready to use. */
  static async start(runner: Kind = "python"): Promise<Seal> {
    const { label, worker } = RUNNERS[runner];
    const files = await filesOf(runner);
    const seal = new Seal();
    const tooLong = setTimeout(() => seal.fail(`${label} did not start`), MAX_STARTING);
    let spoke = false;
    const blocked = () => !spoke && seal.fail("The sealed area was blocked");
    let silent = setTimeout(blocked, MAX_SILENT) as unknown as number;
    seal.frame.addEventListener("load", () => { // Chromium says when a blocked frame has loaded; Firefox doesn't
      clearTimeout(silent);
      silent = setTimeout(blocked, AFTER_LOAD) as unknown as number;
    }, { once: true });
    try {
      await seal.wait((message, done) => {
        spoke = true;
        if (isObject(message) && message.frame === "loaded") seal.send({ code: worker, files, compiler: isCompiler(runner) });
        else if (isObject(message) && message.ready === true) done();
        else seal.fail(`${label} did not start: ${isObject(message) ? message.died : ""}`);
      });
      seal.serves = isCompiler(runner) ? Infinity : MAX_MESSAGES;
      return seal;
    } catch (error) {
      seal.end();
      throw error;
    } finally {
      clearTimeout(tooLong);
      clearTimeout(silent);
    }
  }

  /**
   * Run the driver once (see engine/codedna/sandbox.py for the request; script/host.js takes the same).
   * Rejects if the runner dies or if anything but a correct series of reports comes back.
   */
  run(request: string, heard: (message: SealMessage) => void, program?: Uint8Array): Promise<void> {
    const tests = JSON.parse(request).tests.length as number;
    let next = 0;
    let started = false;
    let last: CaseStatus | null = null;
    const wrong = () => this.fail("The program sent something unexpected");
    const answer = this.wait((message, done) => {
      if (!isObject(message)) return wrong();
      if (message.finished === true) {
        if (started || (next < tests && !(last && STOPPED.has(last)))) return wrong();
        heard({ finished: true });
        return done();
      }
      if (!started && message.start === next && next < tests && !(last && STOPPED.has(last))) {
        started = true;
        return heard({ start: next });
      }
      const result = started && message.case === next ? readCase(message) : null;
      if (!result) return wrong();
      started = false;
      last = result.status;
      heard({ case: next++, ...result });
    });
    this.send({ request, program });
    return answer;
  }

  /** Only for a compiler: the program as bytes, or why there is none. Rejects if the compiler dies. */
  async compile(request: string): Promise<Uint8Array | RawCase> {
    let made: Uint8Array | RawCase | null = null;
    const answer = this.wait((message, done) => {
      if (message instanceof Uint8Array) made = message;
      else if (isObject(message) && isObject(message.problem)) made = readCase({ ...message.problem, output: "" });
      if (made) done();
      else this.fail("The compiler stopped working");
    });
    this.send({ request });
    await answer;
    return made!;
  }

  /** Stop it at once, whatever it is doing. */
  end() {
    if (this.ended) return;
    this.ended = true;
    removeEventListener("message", this.listen);
    this.frame.remove(); // its worker ends with it
    this.fail("The program was stopped");
  }

  private fail(reason: string) {
    this.done?.(new Error(reason));
  }

  private send(message: object) {
    this.frame.contentWindow?.postMessage(message, "*"); // the frame has no origin to name
  }

  private wait(hear: (message: unknown, done: () => void) => void): Promise<void> {
    if (this.ended) return Promise.reject(new Error("The program was stopped"));
    return new Promise((resolve, reject) => {
      const done = (error?: Error) => {
        this.done = null;
        this.hear = () => {};
        if (error) reject(error);
        else resolve();
      };
      this.done = done;
      this.hear = (message) => hear(message, done);
    });
  }

  private messages = 0;
  private serves = MAX_MESSAGES; // how many messages are normal
  private listen = ({ source, data }: MessageEvent) => {
    if (source !== this.frame.contentWindow) return;
    if (++this.messages > this.serves) return this.fail("The program sent too many messages");
    if (typeof data !== "string") return this.hear(data); // from runner.html itself
    if (data.length > MAX_TEXT) return this.fail("The program sent too much at once");
    let message: unknown = null;
    try {
      message = JSON.parse(data);
    } catch {
      // stays null, which nobody expects
    }
    if (isObject(message) && "frame" in message) message = null; // only runner.html says that
    this.hear(message);
  };
}
