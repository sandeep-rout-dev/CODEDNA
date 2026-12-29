import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { classZip } from "./example";

test.setTimeout(240_000);

/** The first time each of these files is asked for, half of it arrives, nothing, or it never ends. */
async function breakOnce(page: Page, broken: Record<string, "half" | "lost" | "stalls">) {
  const seen: string[] = [];
  await page.route("**/vendor/**", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").at(-1)!;
    const how = broken[name];
    if (!how || seen.includes(name)) return route.continue();
    seen.push(name);
    if (how === "stalls") return; // no answer, ever
    if (how === "lost") return route.abort("connectionreset");
    const folder = readFileSync("public/vendor/version.txt", "utf8");
    const whole = readFileSync(`public/vendor/${folder}/${name}`);
    return route.fulfill({ body: whole.subarray(0, whole.length >> 1), contentType: name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" });
  });
  return seen;
}

for (const [what, broken] of [
  ["the engine is cut short", { "pyodide.asm.wasm": "half", "tree-sitter-python.wasm": "half" }],
  ["parts of it are lost", { "engine.zip": "lost", "python_stdlib.zip": "half", "web-tree-sitter.wasm": "lost", "pyodide.asm.mjs": "lost" }],
] as const)
  test(`${what}, and the comparison still works without a word`, async ({ page }) => {
    const seen = await breakOnce(page, broken);
    await page.goto("/#/tools/similarity");
    await page.getByRole("button", { name: "Use an example" }).click();
    await page.getByRole("button", { name: "Compare" }).click();
    await expect(page.getByRole("img", { name: /^Similarity \d/ })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(seen.length).toBeGreaterThan(0);
  });

test("a newer language's parser that is cut short is fetched again", async ({ page }) => {
  const seen = await breakOnce(page, { "tree-sitter-go.wasm": "half" });
  await page.goto("/#/tools/similarity");
  const code = "package main\n\nfunc total(xs []int) int {\n\tt := 0\n\tfor _, x := range xs {\n\t\tt += x\n\t}\n\treturn t\n}\n";
  await page.getByLabel("Upload files").setInputFiles(["a.go", "b.go"].map((name) => ({ name, mimeType: "text/plain", buffer: Buffer.from(code) })));
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("img", { name: /^Similarity 1\.00/ })).toBeVisible({ timeout: 60_000 });
  expect(seen).toEqual(["tree-sitter-go.wasm"]);
});

test("the Code Tester gets over a broken download too", async ({ page }) => {
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab.zip", mimeType: "application/zip", buffer: classZip() });
  await page.getByRole("button", { name: "Compare 12 submissions" }).click();
  await page.getByRole("tab", { name: "Tests" }).click({ timeout: 60_000 });
  const seen = await breakOnce(page, { "pyodide.sealed.mjs": "half", "python_stdlib.zip": "lost" });
  await page.getByRole("button", { name: "Add a test" }).click();
  await page.getByLabel("Input of test 1").fill("40 50");
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("12 run · 0 not run")).toBeVisible({ timeout: 120_000 });
  expect(seen).toHaveLength(2);
});

for (const file of ["pyodide.asm.wasm", "tree-sitter-cpp.wasm"])
  test(`${file} stalls without an end, and the engine is started again`, async ({ page }) => {
    const seen = await breakOnce(page, { [file]: "stalls" });
    await page.goto("/#/tools/similarity");
    await page.getByRole("button", { name: "Use an example" }).click();
    await page.getByRole("button", { name: "Compare" }).click();
    await expect(page.getByRole("img", { name: /^Similarity \d/ })).toBeVisible({ timeout: 100_000 }); // it notices after a minute
    expect(seen).toEqual([file]);
  });
