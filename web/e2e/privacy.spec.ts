import { strToU8, zipSync } from "fflate";
import { expect, test } from "@playwright/test";

test("comparing a class sends nothing anywhere", async ({ page, baseURL }) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  const code = (n: number) => strToU8(`# MARKERCODE\ntotal = 0\nfor i in range(${n}):\n    total += i * i\nprint(total)\n`);
  await page.goto("/");
  await page.getByLabel("Put your name in the code").fill("MARKERVISITOR");
  await expect(page.getByRole("group", { name: /^The program in/ })).toContainText("MARKERVISITOR");
  await page.getByRole("link", { name: "Check a class" }).first().click();
  await page.getByLabel("Choose files").setInputFiles({
    name: "MARKERTITLE.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "MARKERNAME/MARKERFILE.py": code(5), "other/a.py": code(9), "third/b.py": code(7) })),
  });
  await page.getByRole("button", { name: "Compare 3 submissions" }).click();
  await page.getByRole("link", { name: /MARKERNAME/ }).first().click({ timeout: 60_000 });
  await page.getByLabel("Notes").fill("MARKERNOTE");
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("article")).toContainText("MARKERCODE");

  expect(sent.length).toBeGreaterThan(5);
  expect(sent.filter((s) => s.includes("MARKER"))).toEqual([]);
  const elsewhere = sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`));
  expect(elsewhere).toEqual([]);
  expect(page.url()).not.toContain("MARKER");
});

test("running tests sends nothing anywhere", async ({ page, baseURL }) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  const code = (n: number) => strToU8(`# MARKERCODE ${n}\nprint(input() * ${n})\n`);
  await page.goto("/#/new");
  await page.getByLabel("Choose files").setInputFiles({
    name: "class.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "MARKERNAME/a.py": code(1), "other/b.py": code(2), "third/c.py": code(1) })),
  });
  await page.getByRole("button", { name: "Compare 3 submissions" }).click();
  await page.getByRole("tab", { name: "Tests" }).click({ timeout: 60_000 });
  await page.getByRole("button", { name: "Add a test" }).click();
  await page.getByLabel("Input of test 1").fill("MARKERINPUT");
  await page.getByLabel("Expected answer of test 1").fill("MARKEREXPECTED");
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("3 run · 0 not run")).toBeVisible({ timeout: 120_000 });
  await page.getByRole("button", { name: "MARKERNAME" }).click();
  await expect(page.getByRole("group", { name: "What MARKERNAME's program did" })).toContainText("MARKERINPUT");

  expect(sent.filter((s) => s.includes("MARKER"))).toEqual([]);
  // The sealed area has no origin of its own: it reads Python's loader from memory, as a data: address
  const elsewhere = sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !s.startsWith("GET data:text/javascript") && !s.startsWith(`GET blob:${baseURL}/`));
  expect(elsewhere).toEqual([]);
  expect(page.url()).not.toContain("MARKER");
});

test("the two-program tools and the live demo send nothing anywhere", async ({ page, baseURL }) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/");
  await page.getByRole("button", { name: "Change the code" }).click();
  await page.getByRole("textbox", { name: "Program B" }).click();
  await page.keyboard.insertText("# MARKERDEMO\n");
  await expect(page.getByText("The programs have changed since. Compare again.")).toBeVisible();
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await page.getByRole("region", { name: "Result" }).getByRole("img", { name: /^Similarity/ }).waitFor({ timeout: 60_000 });
  await page.goto("/#/tools/similarity");
  for (const [side, value] of [["A", "1"], ["B", "1"]]) {
    await page.getByRole("textbox", { name: `Program ${side}` }).click();
    await page.keyboard.insertText(`# MARKERCODE\nprint(input())\n#${value}\n`);
  }
  await page.getByLabel("Language of program A").selectOption("Python");
  await page.getByLabel("Language of program B").selectOption("Python");
  await page.getByRole("radio", { name: "Type them myself" }).check();
  await page.getByLabel(/^Inputs, with/).fill("MARKERINPUT");
  await page.getByRole("button", { name: "Run both" }).click();
  await expect(page.getByText("The same on 1 of 1 inputs")).toBeVisible({ timeout: 60_000 });
  expect(sent.filter((s) => s.includes("MARKER"))).toEqual([]);
  expect(sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !/^GET (blob|data):/.test(s))).toEqual([]);
});

test("the security policy blocks other addresses, from the page and from a worker", async ({ page, baseURL }) => {
  await page.goto("/#/tools/batch");
  // The same server under another name counts as another address, and nothing leaves the computer.
  const other = `http://localhost:${new URL(baseURL!).port}/icon.svg`;
  const attempt = (url: string) => fetch(url, { mode: "no-cors" }).then(() => "sent", () => "blocked");
  expect(await page.evaluate(attempt, other)).toBe("blocked");
  const worker = page.workers()[0] ?? (await page.waitForEvent("worker"));
  expect(await worker.evaluate(attempt, other)).toBe("blocked");
  expect(await worker.evaluate(() => fetch("/icon.svg").then((r) => r.status))).toBe(200);
});
