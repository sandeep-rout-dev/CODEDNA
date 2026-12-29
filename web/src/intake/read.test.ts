import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { EXTENSIONS, languagesIn } from "./languages";
import { decode, IntakeError, readUpload } from "./read";

const file = (name: string, bytes: Uint8Array | string) =>
  new File([bytes as BlobPart], name.split("/").at(-1)!);
const zip = (entries: Record<string, Uint8Array | string>) =>
  zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) =>
    [k, typeof v === "string" ? strToU8(v) : v])));
const paths = async (...files: File[]) => (await readUpload(files)).map((f) => f.path);

test("the same file types as the engine", () => {
  const python = readFileSync("../engine/codedna/parsing.py", "utf8");
  const table = python.slice(python.indexOf("EXTENSIONS = {"), python.indexOf("}", python.indexOf("EXTENSIONS = {")));
  const pairs = [...table.matchAll(/"(\w+)": "(\w+)"/g)].map(([, a, b]) => [a, b]);
  expect(pairs.length).toBeGreaterThan(10);
  expect(EXTENSIONS).toEqual(Object.fromEntries(pairs));
});

test("the languages of a request come from its paths, never from what is in a file", () => {
  const files = [{ path: "a/Main.CS", text: '{"path":"x.go"} "path":"y.kt"' }, { path: 'odd "name".php', text: "" }, { path: "notes.txt", text: "" }];
  expect([...languagesIn(JSON.stringify({ submissions: [{ name: '"path":"z.ts"', files }] }))].sort()).toEqual(["csharp", "php"]);
});

test("text in common encodings is readable, and binary files are not text", () => {
  expect(decode(new Uint8Array([0xef, 0xbb, 0xbf, 0x61]))).toBe("a");
  expect(decode(new Uint8Array([0xff, 0xfe, 0x61, 0, 0xe9, 0]))).toBe("aé");
  expect(decode(new Uint8Array([0xfe, 0xff, 0, 0x61]))).toBe("a");
  expect(decode(new Uint8Array([0x63, 0xe9]))).toBe("cé"); // Windows-1252
  expect(decode(strToU8("é 😀"))).toBe("é 😀");
  expect(decode(new Uint8Array([0x61, 0, 0x62, 1]))).toBeNull();
  expect(decode(strToU8("a\r\nb"))!.split("\n")).toHaveLength(2); // the engine counts \n too
});

test("a zip's files are read, without system and build files", async () => {
  const found = await readUpload([file("lab.zip", zip({
    "asha/a.py": "x = 1", "asha/.DS_Store": "x", "__MACOSX/asha/._a.py": "x",
    "asha/node_modules/lib/x.js": "x", "asha/build/Out.java": "x", "asha/notes.pdf": "x", "dev/a.py": "x",
  }))]);
  expect(found.map((f) => f.path)).toEqual(["asha/a.py", "asha/notes.pdf", "dev/a.py"]);
  expect(found[0].text).toBe("x = 1");
});

test("backslash paths, non-English names and paths that climb out are cleaned", async () => {
  expect(await paths(file("lab.zip", zip({
    "चित्रा\\a.py": "x", "../../etc/b.py": "x", "/abs/c.py": "x", "./d/./e.py": "x",
  })))).toEqual(["चित्रा/a.py", "etc/b.py", "abs/c.py", "d/e.py"]);
});

test("names written as UTF-8 without saying so are still read", async () => {
  const bytes = zip({ "é/a.py": "x" });
  for (let i = 0; i < bytes.length - 4; i++) {
    const sign = bytes[i] === 0x50 && bytes[i + 1] === 0x4b;
    if (sign && bytes[i + 2] === 1) bytes[i + 9] &= ~0x08; // central directory flag
    if (sign && bytes[i + 2] === 3) bytes[i + 7] &= ~0x08;
  }
  expect(await paths(file("lab.zip", bytes))).toEqual(["é/a.py"]);
});

test("a zip inside a student's folder is unpacked once, a zip inside that is not", async () => {
  const inner = zip({ "Main.java": "class A {}", "more.zip": zip({ "x.py": "x" }) });
  expect(await paths(file("lab.zip", zip({ "asha/work.zip": inner, "bilal.zip": inner })))).toEqual([
    "asha/work/Main.java", "asha/work/more.zip", "bilal/Main.java", "bilal/more.zip",
  ]);
});

test("several uploads: each zip becomes a folder", async () => {
  expect(await paths(file("asha.zip", zip({ "a.py": "x" })), file("bilal.py", "y"))).toEqual([
    "asha/a.py", "bilal.py",
  ]);
});

test("a chosen folder keeps its paths", async () => {
  const one = file("a.py", "x");
  Object.defineProperty(one, "webkitRelativePath", { value: "lab4/asha/a.py" });
  expect(await paths(one)).toEqual(["lab4/asha/a.py"]);
});

test("too much data or too many files is refused", async () => {
  const bomb = file("b.zip", zip({ "a.py": new Uint8Array(3_000_000).fill(97) }));
  expect(bomb.size).toBeLessThan(10_000);
  await expect(readUpload([bomb], { limits: { bytes: 1_000_000, files: 10 } })).rejects.toThrow(/larger than 1 MB/);
  const many = file("m.zip", zip({ "a.py": "x", "b.py": "x", "c.py": "x" }));
  await expect(readUpload([many], { limits: { bytes: 1e6, files: 2 } })).rejects.toThrow(/more than 2 files/);
  const nested = file("n.zip", zip({ "asha/w.zip": zip({ "a.py": new Uint8Array(3_000_000).fill(97) }) }));
  await expect(readUpload([nested], { limits: { bytes: 1_000_000, files: 10 } })).rejects.toThrow(IntakeError);
});

test("a size that lies does not get around the limit", async () => {
  const bytes = zip({ "a.py": new Uint8Array(3_000_000).fill(97) });
  for (let i = 0; i < bytes.length - 4; i++)
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 1) bytes.set([5, 0, 0, 0], i + 24);
  await expect(readUpload([file("a.zip", bytes)], { limits: { bytes: 1_000_000, files: 10 } })).rejects.toThrow(/larger/);
});

test("damaged and password-protected zips give a plain message", async () => {
  const good = zip({ "a.py": "x = 1\n".repeat(50) });
  await expect(readUpload([file("a.zip", good.slice(0, 60))])).rejects.toThrow(/a\.zip is damaged/);
  const locked = good.slice();
  for (let i = 0; i < locked.length - 4; i++)
    if (locked[i] === 0x50 && locked[i + 1] === 0x4b && locked[i + 2] === 1) locked[i + 8] |= 1;
  await expect(readUpload([file("a.zip", locked)])).rejects.toThrow(/a\.zip is password-protected/);
});

const locked = (bytes: Uint8Array) => {
  const copy = bytes.slice();
  for (let i = 0; i < copy.length - 4; i++)
    if (copy[i] === 0x50 && copy[i + 1] === 0x4b && copy[i + 2] === 1) copy[i + 8] |= 1;
  return copy;
};
const rows = async (...files: File[]) =>
  Object.fromEntries((await readUpload(files)).map((f) => [f.path, f.problem ?? "ok"]));

test("one student's damaged or locked zip does not stop the class, and says what is wrong", async () => {
  const bad = { "asha/w.zip": "not a zip", "bilal.zip": locked(zip({ "a.py": "x" })), "dev/a.py": "x" };
  const want = { "asha/w.zip": "is damaged", "bilal.zip": "is password-protected", "dev/a.py": "ok" };
  expect(await rows(file("lab.zip", zip(bad)))).toEqual(want);
});

test("a bad zip among several uploads does not stop the others", async () => {
  expect(await rows(
    file("asha.zip", "not a zip"), file("bilal.zip", locked(zip({ "a.py": "x" }))), file("dev.zip", zip({ "a.py": "x" })),
  )).toEqual({ "asha.zip": "is damaged", "bilal.zip": "is password-protected", "dev/a.py": "ok" });
});

test("a damaged file inside a zip is named and the rest is read", async () => {
  const bytes = zip({ "asha/a.py": "x = 1\n".repeat(90), "dev/a.py": "x" });
  bytes[30 + "asha/a.py".length] = 0xff; // the start of the first file's compressed data
  expect(await rows(file("lab.zip", bytes))).toEqual({ "asha/a.py": "is damaged", "dev/a.py": "ok" });
});

test("a student whose files are all left out, or whose folder is empty, is still listed", async () => {
  expect(await rows(file("lab.zip", zip({
    "lab/": "", "lab/.DS_Store": "x", "lab/asha/build/Out.java": "x", "lab/bilal/": "", "lab/chitra/.git/config": "x",
    "lab/dev/a.py": "x", "lab/dev/empty/": "", "__MACOSX/lab/._dev": "x",
  })))).toEqual({
    "lab/asha/": "left out", "lab/bilal/": "empty", "lab/chitra/": "left out", "lab/dev/a.py": "ok", "lab/dev/empty/": "empty",
  });
});

test("a student named like a build folder is read", async () => {
  expect(await rows(file("lab.zip", zip({
    "lab/bin/a.py": "x", "lab/bin/bin/b.py": "x", "lab/target.zip": zip({ "a.py": "x" }), "lab/dev/a.py": "x",
  })))).toEqual({ "lab/bin/a.py": "ok", "lab/target/a.py": "ok", "lab/dev/a.py": "ok" });
});

test("submissions with the same name from different places stay apart", async () => {
  expect(await paths(file("main.py", "x"), file("main.py", "y"), file("asha.zip", zip({ "a.py": "x" })),
                     file("asha.zip", zip({ "a.py": "y" })))).toEqual([
    "main.py", "main (2).py", "asha/a.py", "asha (2)/a.py",
  ]);
  expect(await paths(file("lab.zip", zip({ "asha.zip": zip({ "a.py": "x" }), "asha/b.py": "x" })))).toEqual([
    "asha (2)/a.py", "asha/b.py",
  ]);
});

test("a source file that is not text is marked", async () => {
  const [found] = await readUpload([file("a.py", new Uint8Array([1, 0, 2]))]);
  expect(found).toEqual({ path: "a.py", text: "", problem: "is not text" });
});
