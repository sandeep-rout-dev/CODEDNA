import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { classZip } from "./example";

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
