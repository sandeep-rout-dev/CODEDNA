import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { problems } from "./contrast";
import { classZip } from "./example";

test.setTimeout(240_000);

/** bilal's program from the class in example.ts, in Go, among others from a year before. */
const translated = `package main

import "fmt"

func main() {
	marks := []int{}
	var n, x int
	fmt.Scan(&n)
	for i := 0; i < n; i++ {
		fmt.Scan(&x)
		marks = append(marks, x)
	}
	sum := 0
	good := 0
	for _, m := range marks {
		if m >= 40 {
			good++
		}
		sum += m
	}
	top := marks[0]
	for _, m := range marks {
		if m > top {
			top = m
		}
	}
	fmt.Println(sum/len(marks), top, good)
}
`;
const lastYear = () => Buffer.from(zipSync(Object.fromEntries([
  ["old/omar/main.go", translated],
  ["old/student1/main.py", "print(sum(map(int, input().split())))\n"],
  ["old/pia/a.php", "<?php\nforeach (explode(' ', readline()) as $w) { echo strrev($w); }\n"],
  ["old/ravi/A.kt", "fun f(n: Int): Int = if (n < 2) 1 else n * f(n - 1)\nfun main() { println(f(readln().toInt())) }\n"],
  ["old/sana/P.cs", "using System;\nclass P { static void Main() { var n = int.Parse(Console.ReadLine()); while (n != 1) { Console.WriteLine(n); n = n % 2 == 0 ? n / 2 : 3 * n + 1; } } }\n"],
  ["old/tara/a.ts", "const seen: Record<string, number> = {};\nfor (const w of prompt()!.split(' ')) seen[w] = (seen[w] ?? 0) + 1;\nconsole.log(Object.entries(seen).sort());\n"],
].map(([path, text]) => [path, strToU8(text)]))));

async function check(page: Page, name: string, buffer: Buffer, count: number, before?: () => Promise<unknown>) {
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: `${name}.zip`, mimeType: "application/zip", buffer });
  await before?.();
  await page.getByRole("button", { name: `Compare ${count} submissions` }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible({ timeout: 90_000 });
}

test("a match with last year's class is found, across languages, and nothing is sent anywhere", async ({ page, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await check(page, "Lab 2025", lastYear(), 6);
  await expect(page.getByRole("tab", { name: /Skipped/ })).toContainText("0");
  await check(page, "Lab 2026", classZip(), 12);
  const alone = await page.getByRole("tabpanel").innerText();

  await check(page, "Lab 2026", classZip(), 12, () => page.getByRole("checkbox", { name: /Lab 2025/ }).check());
  expect(await page.getByRole("tabpanel").innerText()).toBe(alone); // the class's own list is the same
  await page.getByRole("tab", { name: /Earlier classes/ }).click();
  await expect(page.getByText("Compared with Lab 2025 (6): 72 pairs.")).toBeVisible();
  await expect(page.getByRole("link", { name: "bilal and omar (Lab 2025)" })).toBeVisible();
  for (const theme of ["light", "dark", "glow"]) {
    await page.evaluate((t) => localStorage.setItem("codedna-theme", t), theme);
    await page.reload();
    await page.getByRole("tab", { name: /Earlier classes/ }).click();
    expect(await problems(page), theme).toEqual([]);
  }

  const waiting = page.waitForEvent("download");
  await page.getByRole("tab", { name: /To review/ }).click();
  await page.getByRole("button", { name: "Export to spreadsheet" }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("Lab 2026.csv");
  expect(readFileSync(await download.path(), "utf8")).toMatch(/\r\nbilal,omar,0\.\d{4},0\.\d{4},Yes,Not looked at,Lab 2025\r\n/);

  // (Edge shows a page of its own about the download.)

  // The earlier class goes; its submission that matched stays with this one.
  const here = page.url();
  await page.goto("/#/tools/batch");
  await page.getByRole("link", { name: "Lab 2025" }).click();
  await page.getByRole("button", { name: "Delete class" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Batch Check" })).toBeVisible();
  await page.goto(here);
  await page.getByRole("tab", { name: /Earlier classes/ }).click();
  await page.getByRole("link", { name: "bilal and omar (Lab 2025)" }).click();
  await expect(page.getByText(/Written in Python and Go/)).toBeVisible();
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("article")).toContainText("marks = append(marks, x)");

  expect(sent.filter((s) => /bilal|omar|Lab|append/.test(s))).toEqual([]);
  expect(sent.filter((s) => !s.startsWith("GET edge://") && !s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`))).toEqual([]);
});

test("choosing earlier classes fits a phone, and has no accessibility problem", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await check(page, "Lab 2025", lastYear(), 6);
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab.zip", mimeType: "application/zip", buffer: classZip() });
  await page.getByRole("checkbox", { name: /Lab 2025/ }).check();
  for (const width of [390, 590, 900, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(300); // until the header has its new place: axe can't judge colours while it moves
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}`).toBeLessThanOrEqual(0);
    expect(await problems(page), `${width}`).toEqual([]);
  }
});

test("a switch near the foot of the window takes the click, and the page doesn't move away under the mouse", async ({ page }) => {
  await check(page, "Lab 2025", lastYear(), 6);
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab.zip", mimeType: "application/zip", buffer: classZip() });
  const box = page.getByRole("checkbox", { name: /Lab 2025/ });
  await box.waitFor();
  let pressed = 0;
  for (let above = 40; above < 260; above += 20) {
    await box.evaluate((e, a) => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollBy({ top: e.getBoundingClientRect().top - (innerHeight - a), behavior: "instant" }); }, above);
    const at = (await box.boundingBox())!;
    const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
    if (!(await box.evaluate((e, [x, y]) => document.elementFromPoint(x, y) === e, [x, y]))) continue; // under the bar with Compare
    const before = await box.isChecked();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.waitForTimeout(50); // as long as a person takes
    await page.mouse.up();
    expect(await box.isChecked(), `${above} above the foot`).toBe(!before);
    pressed++;
  }
  expect(pressed).toBeGreaterThan(3);
});
