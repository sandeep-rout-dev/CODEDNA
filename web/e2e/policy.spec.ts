import { expect, test } from "@playwright/test";
import { PAGES } from "./pages";

test("no page breaks the security policy, in any theme", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { broken: string[] }).broken = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as unknown as { broken: string[] }).broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  for (const theme of ["dark", "glow", "light"]) {
    for (const path of PAGES) {
      await page.goto(`/#${path}`);
      await page.evaluate((t) => localStorage.setItem("codedna-theme", t), theme);
      await page.reload();
      await page.getByRole("heading", { level: 1 }).first().waitFor();
      await page.waitForTimeout(300); // late styles and fonts
      expect(await page.evaluate(() => (window as unknown as { broken: string[] }).broken), `${theme} ${path}`).toEqual([]);
    }
  }
});
