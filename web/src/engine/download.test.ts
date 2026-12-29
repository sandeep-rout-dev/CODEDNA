import { afterEach, expect, test, vi } from "vitest";
import { download } from "./download";

const whole = new Uint8Array([1, 2, 3, 4]);
const sizes = { "a.wasm": 4 };
const answers = (...list: (Uint8Array | number | "lost")[]) => {
  const asked: RequestInit[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_: string, options: RequestInit = {}) => {
    asked.push(options);
    const next = list.shift()!;
    if (next === "lost") throw new TypeError("Failed to fetch");
    return typeof next === "number" ? new Response("", { status: next }) : new Response(next as BlobPart);
  }));
  return asked;
};
const get = (name = "a.wasm") => download(name, { sizes, pause: 0 });
afterEach(() => vi.unstubAllGlobals());

test("a file that arrives whole is asked for once", async () => {
  const asked = answers(whole);
  expect(await get()).toEqual(whole);
  expect(asked).toHaveLength(1);
});

test("a file that is cut short or lost is asked for again, past the browser's own copy", async () => {
  const asked = answers(whole.slice(0, 2), "lost", whole);
  expect(await get()).toEqual(whole);
  expect(asked.map((a) => a.cache)).toEqual([undefined, "reload", "reload"]);
});

test("a busy server is asked again, but a file that isn't there is not", async () => {
  answers(503, whole);
  expect(await get()).toEqual(whole);
  const asked = answers(404, whole);
  await expect(get()).rejects.toThrow("404");
  expect(asked).toHaveLength(1);
});

test("after three times it gives up", async () => {
  const asked = answers("lost", "lost", "lost", whole);
  await expect(get()).rejects.toThrow("Failed to fetch");
  expect(asked).toHaveLength(3);
});

test("a file of unknown size is taken as it is", async () => {
  answers(whole.slice(0, 2));
  expect(await get("b.wasm")).toHaveLength(2);
});

/** Sends its parts `gap` milliseconds apart, and after them nothing more. */
const slowly = (gap: number, parts: Uint8Array[], ends = true) => new Response(new ReadableStream({
  async start(to) {
    for (const part of parts) {
      await new Promise((r) => setTimeout(r, gap));
      to.enqueue(part);
    }
    if (ends) to.close();
  },
}));

test("a download that stops without ending is given up, and asked for again", async () => {
  const list = [() => new Promise<Response>(() => {}), async () => slowly(1, [whole.slice(0, 2)], false), async () => new Response(whole)];
  const signals: AbortSignal[] = [];
  vi.stubGlobal("fetch", (_: string, options: RequestInit) => (signals.push(options.signal!), list.shift()!()));
  expect(await download("a.wasm", { sizes, pause: 0, still: 40 })).toEqual(whole);
  expect(signals.map((s) => s.aborted)).toEqual([true, true, false]);
});

test("a slow download that goes on is left alone, however long it takes, and tells that it goes on", async () => {
  const ask = vi.fn(async () => slowly(30, [...whole].map((byte) => new Uint8Array([byte]))));
  vi.stubGlobal("fetch", ask);
  const onProgress = vi.fn();
  expect(await download("a.wasm", { sizes, pause: 0, still: 70, onProgress })).toEqual(whole); // 120 in all
  expect(ask).toHaveBeenCalledTimes(1);
  expect(onProgress.mock.calls.length).toBeGreaterThanOrEqual(4);
});
