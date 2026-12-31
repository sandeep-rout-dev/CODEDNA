/**
 * Runs a program that compiler.js made, on every test, and reports as engine/codedna/sandbox.py does. The program is
 * WebAssembly: it reaches only its own memory and the few functions below, which read the input and take the output.
 */
const OK = 0, BAD = 8, MISSING = 44, NOT_HERE = 52, SCREEN = 2;
const START = 1_767_225_600_000; // the clock starts at the same moment every time, so that time(0) as a seed gives the same numbers
class End extends Error {}

export function start(bytes) {
  const module = new WebAssembly.Module(bytes);
  return (request, report) => {
    const asked = JSON.parse(request);
    for (const [i, test] of asked.tests.entries()) {
      report(JSON.stringify({ start: i }));
      const result = one(module, test, asked.outputLimit);
      if (result.status === "ok" && usesLong(asked.files)) result.detail = "uses long";
      report(JSON.stringify({ case: i, path: null, line: null, ...result }));
      if (result.status === "output_limit" || result.status === "memory") return;
    }
  };
}

/** Plain long has 32 bits here and on Windows, and 64 on Linux and Macs. The page says so beside a wrong answer. */
const usesLong = (files) => files.some((f) => /(?<!\blong\s+)\blong\b(?!\s+(?:long|double)\b)/.test(f.text));

function one(module, input, limit) {
  const given = new TextEncoder().encode(input);
  const text = new TextDecoder(), errors = new TextDecoder();
  let at = 0, output = "", said = "", over = false, slept = 0, seed = 0x2f6e2b1, memory;
  const began = performance.now();
  const view = () => new DataView(memory.buffer);
  const time = () => performance.now() - began + slept;
  const wasi = {
    args_sizes_get: (count, size) => (view().setUint32(count, 1, true), view().setUint32(size, 8, true), OK),
    args_get: (list, room) => (view().setUint32(list, room, true), new Uint8Array(memory.buffer).set(new TextEncoder().encode("program\0"), room), OK),
    environ_sizes_get: (count, size) => (view().setUint32(count, 0, true), view().setUint32(size, 0, true), OK),
    environ_get: () => OK,
    clock_res_get: (_, to) => (view().setBigUint64(to, 1_000_000n, true), OK),
    clock_time_get: (which, __, to) => (view().setBigUint64(to, BigInt(Math.round(((which === 0 ? START : 0) + time()) * 1e6)), true), OK),
    fd_read(fd, parts, count, got) {
      if (fd !== 0) return BAD;
      let total = 0;
      for (let i = 0; i < count; i++) {
        const to = view().getUint32(parts + 8 * i, true), size = view().getUint32(parts + 8 * i + 4, true);
        const piece = given.subarray(at, at + size);
        new Uint8Array(memory.buffer).set(piece, to);
        at += piece.length;
        total += piece.length;
        if (piece.length < size) break;
      }
      return view().setUint32(got, total, true), OK;
    },
    fd_write(fd, parts, count, written) {
      if (fd !== 1 && fd !== 2) return BAD;
      let total = 0;
      for (let i = 0; i < count; i++) {
        const from = view().getUint32(parts + 8 * i, true), size = view().getUint32(parts + 8 * i + 4, true);
        const piece = new Uint8Array(memory.buffer, from, size);
        if (fd === 1) output += text.decode(piece, { stream: true });
        else said = (said + errors.decode(piece, { stream: true })).slice(-2000);
        total += size;
        if (output.length > limit) {
          over = true;
          throw new End();
        }
      }
      return view().setUint32(written, total, true), OK;
    },
    // Output goes out line by line, as on a screen, so that what was printed before a crash is seen.
    fd_fdstat_get: (fd, to) => (fd > 2 ? BAD : (new Uint8Array(memory.buffer).fill(0, to, to + 24), view().setUint8(to, SCREEN), view().setBigUint64(to + 8, fd === 0 ? 2n : 64n, true), OK)),
    fd_fdstat_set_flags: () => OK, fd_close: () => OK, fd_seek: () => 70, fd_tell: () => 70, fd_sync: () => OK, sched_yield: () => OK,
    fd_prestat_get: () => BAD, fd_prestat_dir_name: () => BAD, path_open: () => MISSING, path_filestat_get: () => MISSING,
    /** Only for sleeping. Nobody waits: the clock jumps. */
    poll_oneoff(from, to, count, done) {
      for (let i = 0; i < count; i++) {
        const v = view(), ask = from + 48 * i;
        if (v.getUint8(ask + 8) === 0) {
          const wait = Number(v.getBigUint64(ask + 24, true)) / 1e6;
          slept += v.getUint16(ask + 40, true) & 1 ? Math.max(0, wait - time()) : wait;
        }
        v.setBigUint64(to + 32 * i, v.getBigUint64(ask, true), true);
        v.setUint16(to + 32 * i + 8, OK, true);
        v.setUint8(to + 32 * i + 10, v.getUint8(ask + 8));
      }
      return view().setUint32(done, count, true), OK;
    },
    random_get(to, size) {
      const room = new Uint8Array(memory.buffer, to, size);
      for (let i = 0; i < size; i++) room[i] = (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16;
      return OK;
    },
    proc_exit() { throw new End(); },
  };
  const imports = {};
  for (const { module: from, name } of WebAssembly.Module.imports(module)) (imports[from] ??= {})[name] = wasi[name] ?? (() => NOT_HERE);
  let result = { status: "ok", detail: "" };
  try {
    const instance = new WebAssembly.Instance(module, imports);
    memory = instance.exports.memory;
    instance.exports._start();
  } catch (error) {
    if (over) return { status: "output_limit", output: output.slice(0, limit), detail: "" };
    if (!(error instanceof End)) result = crash(String(error?.message ?? error), said, memory);
  }
  return { ...result, output };
}

/** Every browser words a crash in its own way, and the same crash must read the same. */
function crash(message, said, memory) {
  if (/thread constructor failed/.test(said)) return { status: "unsupported", detail: "threads" };
  if (said.includes("\x01THROW") || said.includes("-fno-exceptions mode")) return { status: "unsupported", detail: "exceptions (throw)" };
  if (memory && memory.buffer.byteLength > 440 * 1024 * 1024) return { status: "memory", detail: "" };
  const last = said.trim().split("\n").at(-1) ?? "";
  if (/^Assertion failed/.test(last)) return { status: "error", detail: last.slice(0, 500) };
  const kinds = [
    [/could not allocate|out of memory|memory.*(?:limit|maximum)/i, "Used more memory than there is"],
    [/call stack|stack overflow|recursion/i, "Too many calls inside each other: a recursion without an end?"],
    [/zero|divide|division by/i, "Divided a whole number by zero"],
    [/out of bounds|out-of-bounds|index out/i, /table|call_indirect/i.test(message) ? "Called a function through a wrong pointer" : "Used memory that doesn't belong to it (segmentation fault)"],
    [/indirect|signature|null function|table/i, "Called a function through a wrong pointer"],
    [/unrepresentable|overflow|convert/i, "Turned a number into one that can't hold it"],
    [/unreachable/i, last && !last.includes("\x01") ? `Ended itself: ${last}` : "Ended itself with abort(), or left a function without the value it should return"],
  ];
  return { status: "error", detail: (kinds.find(([k]) => k.test(message))?.[1] ?? `Crashed: ${message}`).slice(0, 500) };
}
