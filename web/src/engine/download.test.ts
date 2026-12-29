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
