import { expect, test } from "@playwright/test";

const parsers = (urls: string[]) => [...new Set(urls.map((u) => /tree-sitter-(\w+)\.wasm/.exec(u)?.[1]))].filter(Boolean).sort();

test("a newer language's parser is downloaded only when a program needs it", async ({ page }) => {
  const urls: string[] = [];
  page.context().on("request", (r) => urls.push(r.url()));
  await page.goto("/#/tools/cross-language");
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("img", { name: /^Similarity \d/ })).toBeVisible({ timeout: 60_000 });
  expect(parsers(urls)).toEqual(["c", "cpp", "java", "javascript", "python"]);

  await page.getByLabel("Upload files").setInputFiles([
    { name: "total.go", mimeType: "text/plain", buffer: Buffer.from("package main\n\nfunc total(xs []int) int {\n\tt := 0\n\tfor _, x := range xs {\n\t\tif x > 2 {\n\t\t\tt += x\n\t\t}\n\t}\n\treturn t\n}\n") },
    { name: "Total.cs", mimeType: "text/plain", buffer: Buffer.from("class T { int Total(int[] xs) { int t = 0; foreach (var x in xs) { if (x > 2) { t += x; } } return t; } }") },
  ]);
  await expect(page.getByLabel("Language of program A")).toHaveValue("go");
  await expect(page.getByLabel("Language of program B")).toHaveValue("csharp");
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByText("Written in Go and C#")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("img", { name: /^Similarity 1\.00/ })).toBeVisible();
  expect(parsers(urls)).toEqual(["c", "cpp", "csharp", "go", "java", "javascript", "python"]);
});
