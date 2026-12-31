/**
 * Compiles a student's C or C++ with Clang, inside the sealed area. It only reads the program and never runs it,
 * so one compiler serves many students. Answers with the program as bytes, or with why there is none.
 */
import { runClang } from "@yowasp/clang";
import SUPPORT from "virtual:support";

const OUT = "codedna.out.wasm", HELP = "codedna.support.o", EXTRA = "codedna.h";
const MEMORY = 512 * 1024 * 1024, STACK = 8 * 1024 * 1024;
const HEADERS = { // that a normal compiler has and this one doesn't
  "conio.h": "#pragma once\n#ifdef __cplusplus\nextern \"C\" {\n#endif\nint getch(void); int getche(void); int kbhit(void); void clrscr(void);\n#ifdef __cplusplus\n}\n#endif\n#define _getch getch\n#define _getche getche\n#define _kbhit kbhit\n",
  bits: { "stdc++.h": `#pragma once\n${("cassert cctype cerrno cfloat ciso646 climits clocale cmath cstdarg cstddef cstdint cstdio cstdlib cstring ctime cwchar cwctype " +
    "algorithm array bitset chrono complex deque exception forward_list fstream functional initializer_list iomanip ios iosfwd iostream istream iterator limits list locale map memory new numeric " +
    "optional ostream queue random ratio regex set sstream stack stdexcept streambuf string string_view system_error tuple type_traits typeinfo unordered_map unordered_set utility valarray variant vector")
    .split(" ").map((h) => `#include <${h}>`).join("\n")}
namespace std { template <class T> constexpr T __gcd(T a, T b) { while (b) { T c = a % b; a = b; b = c; } return a; } template <class T> constexpr int __lg(T n) { int k = 0; while (n >>= 1) k++; return k; } }
` }, // both are GCC's own, and used a lot
};
// Without optimising, as most people compile: it would remove a division by zero or an endless loop, and hide the mistake.
const FLAGS = ["-O0", "-I.", "-isystem", "codedna.headers", "-w", "-ferror-limit=1", "-fno-caret-diagnostics", "-fno-color-diagnostics", "-D_WASI_EMULATED_SIGNAL", "-D_WASI_EMULATED_PROCESS_CLOCKS"];
// C as most teachers' compilers take it: a forgotten #include is a warning there.
const C = ["-std=gnu17", ...["implicit-function-declaration", "implicit-int", "int-conversion", "incompatible-pointer-types", "return-type", "return-mismatch"].map((w) => `-Wno-error=${w}`), "-Wno-main-return-type"];
const CPP = ["-std=gnu++20", "-Wno-error=register", "-Wno-c++11-narrowing", "-fno-strict-return"] /* a forgotten return gives any value, as with GCC, instead of a crash */;
const LINK = [`-Wl,--max-memory=${MEMORY}`, `-Wl,-z,stack-size=${STACK}`, "-Wl,--stack-first", "-lwasi-emulated-signal", "-lwasi-emulated-process-clocks", "-lc-printscan-long-double"];
const isC = (path) => /\.c$/i.test(path), isSource = (path) => /\.(c|cc|cpp|cxx)$/i.test(path);

/** Windows, graphics and the like: a program that uses them isn't wrong, it was written for another place. */
const ELSEWHERE = /^(windows|graphics|dos|process|winsock2?|direct|io|curses|ncurses|GL\/.*|SDL2?\/.*|boost\/.*|ext\/pb_ds\/.*|bits\/extc\+\+|sys\/(socket|wait|ipc|shm|msg|sem)|netinet\/.*|arpa\/.*|semaphore|spawn|omp|mpi|setjmp|csetjmp)(\.h)?$/i;
const SYSTEM = /\b(fork|vfork|exec[lv][ep]?|waitpid|pthread_\w+|thrd_\w+|sem_\w+|socket|pipe|popen|dlopen|longjmp|setjmp)\b/;
const THREADS = /no (?:member|type|template) named '(thread|jthread|mutex|recursive_mutex|lock_guard|unique_lock|async|future|promise|condition_variable|atomic_\w+|this_thread)'/;

async function clang(args, files) {
  let said = "";
  const text = new TextDecoder();
  try {
    return { made: await runClang(args, files, { stdout: () => {}, stderr: (bytes) => void (bytes && (said += text.decode(bytes, { stream: true }))) }) };
  } catch (error) {
    if (typeof error?.code !== "number") throw error; // the compiler itself is broken
    return { said };
  }
}

const tree = (files) => {
  const root = {};
  for (const { path, text } of files) {
    const parts = path.split("/").filter((p) => p && p !== "." && p !== "..");
    const name = parts.pop();
    let at = root;
    for (const part of parts) at = typeof at[part] === "object" ? at[part] : (at[part] = {});
    if (name) at[name] = text;
  }
  return root;
};

/** The first thing the compiler or the linker complains about. */
function problem(said, files) {
  const cant = (what) => ({ status: "unsupported", detail: what, path: null, line: null });
  const lines = said.split("\n");
  const first = lines.map((l) => /^(?:\.\/)?(.+?):(\d+)(?::\d+)?: (?:fatal )?error: (.*)$/.exec(l)).find(Boolean);
  if (first) {
    const [, path, line, message] = first;
    const missing = /^'([^']+)' file not found/.exec(message)?.[1];
    if (missing && ELSEWHERE.test(missing)) return cant(missing);
    if (THREADS.test(message)) return cant("threads");
    const unknown = /undeclared (?:identifier|function) '(\w+)'/.exec(message)?.[1];
    if (unknown && new RegExp(`^${SYSTEM.source}$`).test(unknown)) return cant(unknown);
    const own = files.some((f) => f.path === path);
    if (!own && /wasi|wasm|WebAssembly|emulat|exception handling|threads/i.test(message)) return cant(/[Ss]etjmp/.test(message) ? "setjmp" : "something of the operating system");
    // An error inside a library's header comes from a line of the student's, which is named further down.
    const from = own ? null : lines.map((l) => /^(?:\.\/)?(.+?):(\d+)(?::\d+)?: note: /.exec(l)).find((m) => m && files.some((f) => f.path === m[1]));
    return { status: "not_compiled", detail: message.slice(0, 500), path: own ? path : from?.[1] ?? null, line: own ? Number(line) : from ? Number(from[2]) : null };
  }
  const symbol = /undefined symbol: (.*)/.exec(said)?.[1];
  if (symbol) {
    if (SYSTEM.test(symbol)) return cant(SYSTEM.exec(symbol)[1]);
    return { status: "not_compiled", detail: /^(main|__main_void|__main_argc_argv)$/.test(symbol) ? "there is no main function" : `${symbol} is used but not defined`, path: null, line: null };
  }
  const twice = /duplicate symbol: (.*)/.exec(said)?.[1];
  return { status: "not_compiled", detail: twice ? `${twice} is defined twice` : (/error: (.*)/.exec(said)?.[1] ?? "The compiler stopped").slice(0, 500), path: null, line: null };
}

let help; // support.c, compiled once
export async function start() {
  const { made, said } = await clang(["clang", "-O1", "-c", "support.c", "-o", HELP], { "support.c": SUPPORT });
  if (!made) throw new Error(`support.c: ${said}`);
  help = made[HELP];
  return compile;
}

/** Of several programs in one folder only the chosen one keeps its main. */
export const MAIN = /(?:^|[;}\s])(?:int|void|auto|signed)?\s*\bmain\s*\(/m;

async function compile({ files, main }) {
  const readable = files.filter((f) => !f.path.startsWith("codedna."));
  const sources = readable.filter((f) => isSource(f.path) && (f.path === main || !MAIN.test(f.text))).map((f) => f.path);
  if (!readable.some((f) => sources.includes(f.path) && /\bmain\b/.test(f.text))) return { status: "not_compiled", detail: "there is no main function", path: null, line: null };
  const plain = sources.every(isC);
  // `void main` is common in older courses. C compilers take it, but here a main without a value would crash.
  const taken = readable.map((f) => ({ ...f, text: isC(f.path) ? f.text.replace(/\bvoid(\s+main\s*\()/, "int$1") : f.text }));
  const all = { ...tree(taken), [HELP]: help, "codedna.headers": HEADERS };
  const whole = readable.map((f) => f.text).join("\n");
  const old = ["gets", "system"].filter((name) => new RegExp(`\\b${name}\\s*\\(`).test(whole) && !new RegExp(`\\b(?:int|char\\s*\\*|void)\\s*${name}\\s*\\(`).test(whole));
  if (old.length) all[EXTRA] = `#pragma once\n#ifdef __cplusplus\nextern "C" {\n#endif\n${old.includes("gets") ? "char *gets(char *line);\n" : ""}${old.includes("system") ? "int system(const char *command);\n" : ""}#ifdef __cplusplus\n}\n#endif\n`;
  const objects = [];
  const between = {};
  /**
   * `int a[n] = {0};` with an n that isn't known yet: GCC takes it in C++, and students write it all the time. Clang
   * doesn't, so it is written as two steps, on the same line.
   */
  const cleared = () => {
    let changed = false;
    for (const f of taken) {
      if (isC(f.path)) continue;
      f.text = f.text.replace(/(\b[A-Za-z_]\w*)((?:\s*\[[^\][{};]*\])+)\s*=\s*\{\s*0?\s*\}\s*;/g, (all, name, size) => (/[A-Za-z_]/.test(size) ? ((changed = true), `${name}${size}; __builtin_memset(${name}, 0, sizeof(${name}));`) : all));
    }
    if (changed) Object.assign(all, tree(taken));
    return changed;
  };
  for (const [i, path] of sources.entries()) { // one by one, because C and C++ take different options
    const object = `codedna.${i}.o`;
    const go = () => clang([isC(path) ? "clang" : "clang++", ...FLAGS, ...(isC(path) ? C : CPP), ...(old.length ? ["-include", EXTRA] : []), "-c", path, "-o", object], all);
    let { made, said } = await go();
    if (!made && !isC(path) && /variable-sized object may not be initialized/.test(said)) {
      if (cleared()) ({ made, said } = await go());
      if (!made && /variable-sized object may not be initialized/.test(said)) return { status: "unsupported", detail: "an array of unknown size with starting values, which only GCC allows", path: null, line: null };
    }
    if (!made) return problem(said, readable);
    between[object] = made[object];
    objects.push(object);
  }
  const { made, said } = await clang([plain ? "clang" : "clang++", ...objects, HELP, ...LINK, "-o", OUT], { ...between, [HELP]: help });
  return made ? made[OUT] : problem(said, readable);
}
