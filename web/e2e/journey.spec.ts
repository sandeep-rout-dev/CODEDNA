import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { classZip } from "./example";

test.setTimeout(240_000);

test("zip, results, pair, mark, reload, report, save to file, delete, restore", async ({ page }) => {
  await page.goto("/#/new");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab 4.zip", mimeType: "application/zip", buffer: classZip() });
  await page.getByLabel(/Submission times/).setInputFiles({
    name: "times.csv", mimeType: "text/csv", buffer: Buffer.from("name,time\nasha,2026-03-01 09:00\nbilal,2026-03-01 12:00\n"),
  });
  await expect(page.getByText("2 of 12 submissions have a time.")).toBeVisible();
  await page.getByRole("button", { name: "Compare 12 submissions" }).click();
  await page.getByRole("link", { name: "asha and bilal" }).click({ timeout: 60_000 });
  await expect(page.getByText(/asha was submitted 3\.0 hours before bilal/)).toBeVisible();

  await page.getByRole("radio", { name: "Follow up" }).check();
  await page.getByLabel("Notes").fill("ask about the average");
  await page.reload(); // at once, before the note's own timer
  await expect(page.getByRole("radio", { name: "Follow up" })).toBeChecked();
  await expect(page.getByLabel("Notes")).toHaveValue("ask about the average");

  await page.getByRole("link", { name: "Report" }).click();
  await page.getByRole("checkbox", { name: "Hide bilal's name" }).check();
  await page.getByRole("checkbox", { name: "Include my notes" }).check();
  await expect(page.getByRole("article")).toContainText("asha and Student B");
  await expect(page.getByRole("article")).toContainText("ask about the average");

  await page.getByRole("link", { name: "Back to the pair" }).click();
  await page.getByRole("link", { name: /All results/ }).click();
  const before = await page.getByRole("tabpanel").innerText();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save to file" }).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe("Lab 4.codedna");
  const backup = readFileSync(await download.path());

  await page.getByRole("button", { name: "Delete class" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Classes you check are kept here")).toBeVisible();

  await page.getByLabel("Open a .codedna file").setInputFiles({ name: "Lab 4.codedna", mimeType: "application/gzip", buffer: backup });
  await expect(page.getByRole("heading", { level: 1, name: "Lab 4" })).toBeVisible();
  expect(await page.getByRole("tabpanel").innerText()).toBe(before);
  await page.getByRole("link", { name: "asha and bilal" }).click();
  await expect(page.getByLabel("Notes")).toHaveValue("ask about the average");
});

test("the engine loading fails: the class is kept and the sample still opens", async ({ page }) => {
  await page.route("**/vendor/**", (route) => route.abort());
  await page.goto("/#/new");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab 4.zip", mimeType: "application/zip", buffer: classZip() });
  await page.getByRole("button", { name: "Compare 12 submissions" }).click();
  await expect(page.getByRole("alert")).toContainText("could not be loaded", { timeout: 60_000 });
  await page.unroute("**/vendor/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible({ timeout: 60_000 });
});

test("tests: write, run, open the shared pair, report, reload, save to file, delete, restore", async ({ page }) => {
  await page.goto("/#/new");
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab 5.zip", mimeType: "application/zip", buffer: classZip() });
  await page.getByRole("button", { name: "Compare 12 submissions" }).click();
  await page.getByRole("tab", { name: "Tests" }).click({ timeout: 60_000 });
  await page.getByRole("button", { name: "Add a test" }).click();
  await page.getByLabel("Input of test 1").fill("50 30 70\n");
  await page.getByLabel("Expected answer of test 1").fill("50 70 3"); // asha and bilal give 50.0 70 2
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("12 run · 0 not run")).toBeVisible({ timeout: 120_000 });
  const shared = page.getByRole("region", { name: "Pairs that share a rare wrong answer" });
  await expect(shared).toContainText("which 2 of 12 programs gave");

  await shared.getByRole("link", { name: "asha and bilal" }).click();
  await expect(page.getByRole("region", { name: "Why these two?" })).toContainText("From your tests");
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("article")).toContainText("From your tests, run on");
  await page.getByRole("link", { name: "Back to the pair" }).click();
  await page.getByRole("link", { name: /All results/ }).click();
  await expect(page.getByRole("tab", { name: "Tests" })).toHaveAttribute("aria-selected", "true");

  await page.reload();
  await page.getByRole("tab", { name: "Tests" }).click();
  await expect(page.getByText("12 run · 0 not run")).toBeVisible();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save to file" }).click();
  const backup = readFileSync(await (await waiting).path());
  await page.getByRole("button", { name: "Delete class" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByLabel("Open a .codedna file").setInputFiles({ name: "Lab 5.codedna", mimeType: "application/gzip", buffer: backup });
  await page.getByRole("tab", { name: "Tests" }).click();
  await expect(page.getByLabel("Input of test 1")).toHaveValue("50 30 70\n");
  await expect(page.getByText("12 run · 0 not run")).toBeVisible();
  await expect(page.getByRole("region", { name: "Pairs that share a rare wrong answer" })).toContainText("asha and bilal");
});
