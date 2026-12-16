import { expect, test } from "vitest";
import { droppedFiles } from "./drop";

type Tree = { [name: string]: Tree | string };
function entry(path: string, content: Tree | string): any {
  const name = path.split("/").at(-1)!;
  if (typeof content === "string")
    return { isFile: true, name, fullPath: path, file: (ok: (f: File) => void) => ok(new File([content], name)) };
  let batches = [Object.entries(content).map(([k, v]) => entry(`${path}/${k}`, v)), []];
  return { isFile: false, name, fullPath: path, createReader: () => ({ readEntries: (ok: (e: any[]) => void) => ok(batches.shift()!) }) };
}
const drop = async (...roots: [string, Tree | string][]) =>
  (await droppedFiles({ items: roots.map(([name, content]) => ({ webkitGetAsEntry: () => entry(`/${name}`, content) })) } as any))
    .map((f) => f.webkitRelativePath);

test("folders are read, and an empty one is still listed", async () => {
  expect(await drop(["lab", { asha: { "a.py": "x" }, bilal: {} }])).toEqual(["lab/asha/a.py", "lab/bilal/"]);
});

test("two dropped things with the same name stay apart", async () => {
  expect(await drop(["main.py", "x"], ["main.py", "y"], ["asha", { "a.py": "x" }], ["asha", { "a.py": "y" }])).toEqual([
    "main.py", "main (2).py", "asha/a.py", "asha (2)/a.py",
  ]);
});
