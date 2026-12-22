import { expect, test } from "@playwright/test";
import { classZip } from "./example";

test("a zip becomes results that are still there after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Check a class" }).first().click();
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab 4.zip", mimeType: "application/zip", buffer: classZip() });
  await expect(page.getByText("Found 12 submissions")).toBeVisible();
  await page.getByRole("button", { name: "Compare 12 submissions" }).click();
  await expect(page.getByText(/12 analysed · 0 skipped/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("row").nth(1)).toContainText("asha and bilal");
  const before = await page.getByRole("tabpanel").innerText();
  await page.reload();
  await expect(page.getByRole("tabpanel")).toBeVisible();
  expect(await page.getByRole("tabpanel").innerText()).toBe(before);
  await page.goto("/#/tools/batch");
  await expect(page.getByRole("link", { name: "Lab 4" })).toBeVisible();
});
