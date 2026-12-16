// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { thirdParty } from "../scripts/third-party.mjs";

const read = (path: string) => readFileSync(path, "utf8").replaceAll("\r\n", "\n").trim();
const text = thirdParty();

test("every library the site ships is listed with its version and full licence", () => {
  const ours = Object.keys(JSON.parse(read("package.json")).dependencies);
  const shipped = [...ours, "scheduler", "d3-dispatch", "d3-quadtree", "d3-timer"];
  for (const name of shipped) {
    const { version } = JSON.parse(read(`node_modules/${name}/package.json`));
    expect(text).toContain(`| ${name} | ${version} |`);
    expect(text, name).toContain(read(name === "pyodide" ? "licenses/pyodide.txt" : `node_modules/${name}/LICENSE`));
  }
});

test("what Pyodide contains is covered too", () => {
  for (const words of ["Mozilla Public License Version 2.0", "PYTHON SOFTWARE FOUNDATION LICENSE VERSION 2", "Emscripten authors",
                       "musl as a whole", "libbzip2", "For Zstandard software", "Jean-loup Gailly", "Thai Open Source Software Center"])
    expect(text).toContain(words);
});
