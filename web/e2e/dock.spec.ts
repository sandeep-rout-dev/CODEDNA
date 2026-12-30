import { expect, type Page, test } from "@playwright/test";

const near = (page: Page) => page.locator("nav.tools a").evaluateAll((all) => (all as HTMLElement[]).map((a) => Number(a.style.getPropertyValue("--near") || 0)));
async function point(page: Page, tab: number) {
  const at = (await page.locator("nav.tools a").nth(tab).boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, 300);
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 8 });
}

test("the tools swell towards the pointer and go back, within the site's own rules", async ({ page }) => {
  const refused: string[] = [];
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && refused.push(m.text()));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/tools/similarity");
  await page.locator("nav.tools a").nth(6).waitFor();
  await point(page, 3);
  await expect.poll(async () => (await near(page))[3]).toBeGreaterThan(0.97);
  await expect.poll(async () => (await near(page))[2]).toBeGreaterThan(0.1);
  const all = await near(page);
  expect(all[2]).toBeLessThan(0.7);
  expect([all[0], all[6]]).toEqual([0, 0]);
  expect(await page.evaluate(() => document.querySelector("nav.tools ul")!.scrollWidth - document.querySelector("nav.tools ul")!.clientWidth)).toBeLessThanOrEqual(0);
  await page.mouse.click(...(await page.locator("nav.tools a").nth(3).boundingBox().then((b) => [b!.x + b!.width / 2, b!.y + b!.height / 2] as const)));
  await expect(page).toHaveURL(/tools\/graph$/); // it can be pressed while it is large
  await page.mouse.move(600, 700);
  await expect.poll(async () => Math.max(...(await near(page)))).toBe(0);
  expect(refused).toEqual([]);
});

test("the tools stay still for people who asked for less motion, and where there is no room", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await page.goto("/#/tools/similarity");
  await point(page, 1);
  await page.waitForTimeout(400);
  expect(Math.max(...(await near(page)))).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await point(page, 1);
  await page.waitForTimeout(400);
  expect(Math.max(...(await near(page)))).toBe(0);
  await page.goto("/");
  expect(await page.getByRole("button", { name: "Compare two programs" }).evaluate((b) => getComputedStyle(b, "::before").content)).toBe("none");
});

test("a light runs round one button, and stops with everything else", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Compare two programs" });
  const state = () => button.evaluate((b) => b.getAnimations({ subtree: true }).filter((a) => (a as CSSAnimation).animationName === "beam").map((a) => a.playState));
  await expect.poll(state).toEqual(["running"]);
  await expect(page.locator(".beam")).toHaveCount(1);
  await page.getByRole("button", { name: "Stop the movement" }).first().click();
  await expect.poll(state).toEqual(["paused"]);
});
