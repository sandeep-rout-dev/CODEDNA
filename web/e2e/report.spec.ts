import { strToU8, zipSync } from "fflate";
import { expect, test } from "@playwright/test";

const long = (name: string) => `${name} = "${"x".repeat(400)}"\nfor i in range(10):\n    print(${name}, i)\n`.repeat(40);

test("no code is cut off when a report is printed", async ({ page, browserName }) => {
  await page.addInitScript(() => localStorage.setItem("codedna-theme", "dark"));
  await page.goto("/#/new");
  await page.getByLabel("Choose files").setInputFiles({
    name: "Long.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "asha/a.py": strToU8(long("first")), "bilal/b.py": strToU8(long("other")) })),
  });
  await page.getByRole("button", { name: "Compare 2 submissions" }).click();
  await page.getByRole("link", { name: "asha and bilal" }).click({ timeout: 60_000 });
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeEnabled();
  await page.setViewportSize({ width: 690, height: 1000 }); // A4 without its margins
  await page.emulateMedia({ media: "print" });
  for (const name of ["Main", "Tools"]) await expect(page.getByRole("navigation", { name })).toBeHidden();
  // Made in the dark theme, which is the default here, and printed dark on white all the same.
  const colours = await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color]);
  expect(colours).toEqual(["dark", "rgb(255, 255, 255)", "rgb(0, 0, 0)"]);
  const cut = await page.evaluate(() => {
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const lines = [...document.querySelectorAll(".line")].filter((line) => {
      const box = line.closest(".files")!.getBoundingClientRect();
      const code = line.querySelector("code")!.getBoundingClientRect();
      return code.right > box.right + 1 || code.width < 50;
    });
    const clipped = [...document.querySelectorAll(".files")].filter((f) => getComputedStyle(f).overflow !== "visible");
    return { wide, lines: lines.length, clipped: clipped.length, total: document.querySelectorAll(".line").length };
  });
  expect(cut).toEqual({ wide: 0, lines: 0, clipped: 0, total: 240 });
  if (browserName === "chromium") {
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true });
    expect((pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) ?? []).length).toBeGreaterThan(2);
  }
});
