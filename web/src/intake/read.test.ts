import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { EXTENSIONS } from "./languages";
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
    "asha/node_modules/lib/x.js": "x", "asha/build/Out.java": "x", "asha/notes.pdf": "x",
  }))]);
  expect(found.map((f) => f.path)).toEqual(["asha/a.py", "asha/notes.pdf"]);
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
  await expect(readUpload([bomb], { bytes: 1_000_000, files: 10 })).rejects.toThrow(/larger than 1 MB/);
  const many = file("m.zip", zip({ "a.py": "x", "b.py": "x", "c.py": "x" }));
  await expect(readUpload([many], { bytes: 1e6, files: 2 })).rejects.toThrow(/more than 2 files/);
  const nested = file("n.zip", zip({ "asha/w.zip": zip({ "a.py": new Uint8Array(3_000_000).fill(97) }) }));
  await expect(readUpload([nested], { bytes: 1_000_000, files: 10 })).rejects.toThrow(IntakeError);
});

test("a size that lies does not get around the limit", async () => {
  const bytes = zip({ "a.py": new Uint8Array(3_000_000).fill(97) });
  for (let i = 0; i < bytes.length - 4; i++)
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 1) bytes.set([5, 0, 0, 0], i + 24);
  await expect(readUpload([file("a.zip", bytes)], { bytes: 1_000_000, files: 10 })).rejects.toThrow(/larger/);
});

test("damaged and password-protected zips give a plain message", async () => {
  const good = zip({ "a.py": "x = 1\n".repeat(50) });
  await expect(readUpload([file("a.zip", good.slice(0, 60))])).rejects.toThrow(/a\.zip is damaged/);
  const locked = good.slice();
  for (let i = 0; i < locked.length - 4; i++)
    if (locked[i] === 0x50 && locked[i + 1] === 0x4b && locked[i + 2] === 1) locked[i + 8] |= 1;
  await expect(readUpload([file("a.zip", locked)])).rejects.toThrow(/a\.zip is password-protected/);
});

test("one student's damaged zip does not stop the class", async () => {
  expect(await paths(file("lab.zip", zip({ "asha/w.zip": "not a zip", "dev/a.py": "x" })))).toEqual([
    "asha/w.zip", "dev/a.py",
  ]);
});

test("an unreadable source file is marked", async () => {
  const [found] = await readUpload([file("a.py", new Uint8Array([1, 0, 2]))]);
  expect(found).toEqual({ path: "a.py", text: "", unreadable: true });
});
