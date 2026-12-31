// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { licenseFile, thirdParty } from "../scripts/third-party.mjs";

const read = (path: string) => readFileSync(path, "utf8").replaceAll("\r\n", "\n").trim();
const text = thirdParty();

test("every library the site ships is listed with its version and full licence", () => {
  const server = ["@vercel/functions", "better-auth", "pg"]; // these run on our server, and no visitor receives them
  const ours = Object.keys(JSON.parse(read("package.json")).dependencies).filter((name) => !server.includes(name));
  const shipped = [...ours, "scheduler", "d3-dispatch", "d3-quadtree", "d3-timer", "motion-dom", "motion-utils",
                   "@codemirror/autocomplete", "@codemirror/lint", "@lezer/common", "@lezer/lr", "@lezer/python", "@lezer/java",
                   "@lezer/cpp", "@lezer/javascript", "style-mod", "w3c-keyname", "crelt", "@marijn/find-cluster-break"];
  for (const name of shipped) {
    const { version } = JSON.parse(read(`node_modules/${name}/package.json`));
    expect(text).toContain(`| ${name} | ${version} |`);
    expect(text, name).toContain(read(licenseFile(name)));
  }
});

test("what Pyodide contains is covered too", () => {
  for (const words of ["Mozilla Public License Version 2.0", "PYTHON SOFTWARE FOUNDATION LICENSE VERSION 2", "Emscripten authors",
                       "musl as a whole", "libbzip2", "For Zstandard software", "Jean-loup Gailly", "Thai Open Source Software Center",
                       "Apache License v2.0 with LLVM Exceptions", "wasi-libc as a whole"])
    expect(text).toContain(words);
});
