import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { classZip } from "./example";

const python = readFileSync("../engine/codedna/explain.py", "utf8");
const BANNED = [...python.slice(python.indexOf("BANNED = ("), python.indexOf(")", python.indexOf("BANNED = ("))).matchAll(/"([^"]+)"/g)].map((m) => m[1]);

test("no page uses a word that states a verdict", async ({ page }) => {
  expect(BANNED).toContain("cheat");
  const check = async (where: string) => {
    const text = await page.evaluate(() => {
      const copy = document.body.cloneNode(true) as HTMLElement;
      copy.querySelectorAll("[data-claims], code").forEach((e) => e.remove()); // students' code is theirs
      return copy.textContent!.toLowerCase();
    });
    expect(BANNED.filter((w) => text.includes(w)), where).toEqual([]);
    expect(text, where).not.toContain("more typical of edited versions");
  };
  await page.goto("/#/");
  await page.getByRole("heading", { name: "How it works" }).waitFor();
  await check("home");
  await page.goto("/#/benchmarks");
  await page.getByRole("table").first().waitFor();
  await check("benchmarks");
  await page.goto("/#/new");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab 4.zip", mimeType: "application/zip", buffer: classZip() });
  await page.getByText("Found 12 submissions").waitFor();
  await check("new class");
  await page.goto("/#/class/sample");
  for (const tab of [/To review/, /All pairs/, "Groups", "Tests", /Skipped/]) {
    await page.getByRole("tab", { name: tab }).click();
    await check(String(tab));
  }
  await page.getByRole("tab", { name: "Tests" }).click();
  await page.getByRole("button", { name: "omar" }).click();
  await check("a student's tests");
  for (let i = 0; i < 120; i += 7) {
    await page.goto(`/#/class/sample/pair/${i}`);
    await page.getByRole("heading", { name: "Why these two?" }).waitFor();
    await check(`pair ${i}`);
  }
  const shared = await page.evaluate(async () => {
    const sample = await (await fetch("/sample.json")).json();
    const { a, b } = sample.tests.results.shared[0];
    return sample.result.pairs.findIndex((p: { a: string; b: string }) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
  });
  for (const at of [`pair/${shared}`, `pair/${shared}/report`]) {
    await page.goto(`/#/class/sample/${at}`);
    await page.getByText("From your tests").waitFor();
    await check(at);
  }
  await page.goto("/#/class/sample/pair/0/report");
  await page.getByRole("heading", { name: "Why these two?" }).waitFor();
  await check("report");
});
