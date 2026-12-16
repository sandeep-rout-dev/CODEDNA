import { strToU8, zipSync } from "fflate";
import { expect, test } from "@playwright/test";

test("comparing a class sends nothing anywhere", async ({ page, baseURL }) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  const code = (n: number) => strToU8(`# MARKERCODE\ntotal = 0\nfor i in range(${n}):\n    total += i * i\nprint(total)\n`);
  await page.goto("/");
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

test("the security policy blocks other addresses, from the page and from a worker", async ({ page }) => {
  await page.goto("/");
  // The same server under another name counts as another address, and nothing leaves the computer.
  const attempt = () => fetch("http://localhost:4817/icon.svg", { mode: "no-cors" }).then(() => "sent", () => "blocked");
  expect(await page.evaluate(attempt)).toBe("blocked");
  const worker = page.workers()[0] ?? (await page.waitForEvent("worker"));
  expect(await worker.evaluate(attempt)).toBe("blocked");
  expect(await worker.evaluate(() => fetch("/icon.svg").then((r) => r.status))).toBe(200);
});
