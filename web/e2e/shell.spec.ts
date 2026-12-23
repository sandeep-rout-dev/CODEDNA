import { expect, type Page, test } from "@playwright/test";
import { PAGES } from "./pages";

const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("no page is wider than its window, from a small phone to a large screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of PAGES) {
    await page.goto(`/#${path}`);
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await wide(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("Log in and Sign up are in the header at every size", async ({ page }) => {
  await page.goto("/");
  for (const width of [360, 390, 600, 768, 960, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole("button", { name: "Log in" })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: /^Sign up/ })).toBeInViewport({ ratio: 1 });
  }
});

test("the Tools menu opens under the mouse and stays open for a click", async ({ page }) => {
  await page.goto("/");
  const tools = page.getByRole("button", { name: "Tools", exact: true });
  const batch = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: /^Batch Check/ });
  await tools.hover();
  await expect(batch).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(batch).toBeHidden();
  await page.mouse.move(700, 600);
  await tools.hover();
  await expect(batch).toBeVisible();
  await tools.click();
  await expect(batch).toBeVisible();
  await batch.click();
  await expect(page.getByRole("heading", { level: 1, name: "Batch Check" })).toBeVisible();
  await expect(batch).toBeHidden();
});

test("the account window keeps the focus, and gives it back", async ({ page, browserName }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log in" }).focus();
  await page.keyboard.press("Enter");
  const box = page.getByRole("dialog", { name: "Welcome back" });
  await expect(box).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    // A browser may step through its own buttons at the end, where the page has no focus.
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  if (browserName !== "webkit") await expect(page.getByRole("button", { name: "Log in" })).toBeFocused();
});

test("the page is light on a dark computer, and a visitor who chose dark never sees light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const colour = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await colour()).toBe("rgb(255, 255, 255)");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  expect(await colour()).toBe("rgb(11, 15, 20)");
  await page.route("**/assets/*.js", (route) => route.abort()); // so only what comes before the page itself has run
  await page.reload();
  expect(await colour()).toBe("rgb(11, 15, 20)");
});

test("nothing moves by itself for people who asked for less, and one press stops it for everyone", async ({ page }) => {
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) =>
    a.playState === "running" && a.effect!.getComputedTiming().iterations === Infinity).length);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  expect(await moving()).toBeGreaterThan(10);
  await page.getByRole("button", { name: "Stop the movement" }).first().click();
  expect(await moving()).toBe(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.getByRole("heading", { level: 1 }).waitFor();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await expect(page.getByRole("button", { name: "Stop the movement" }).first()).toBeHidden();
});

test("the floating bits of code never touch the headline", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1240, 1280, 1366, 1440, 1600, 1920, 2560]) {
    await page.setViewportSize({ width, height: 800 });
    const touching = await page.evaluate(() => {
      const words = document.createRange();
      words.selectNodeContents(document.querySelector("h1")!);
      const lines = [...words.getClientRects()];
      const found = new Set<string>();
      for (const move of document.getAnimations()) {
        const label = (move.effect as KeyframeEffect).target as HTMLElement;
        if (!label?.closest(".floating")) continue;
        for (const part of [0, 0.25, 0.5, 0.75, 0.999]) {
          move.pause();
          move.currentTime = part * (move.effect!.getComputedTiming().duration as number);
          const box = label.getBoundingClientRect();
          // a line's box is taller than its letters
          if (lines.some((l) => box.left < l.right && box.right > l.left && box.top < l.bottom - 14 && box.bottom > l.top + 14)) found.add(label.textContent!);
        }
      }
      return [...found];
    });
    expect(touching, `at ${width}`).toEqual([]);
  }
});

test("the seven cards slide with the buttons, to the end and back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const [back, on] = [page.getByRole("button", { name: "Previous tools" }), page.getByRole("button", { name: "More tools" })];
  const last = page.getByRole("region", { name: "Seven tools, one engine" }).getByRole("link", { name: /^Templates/ });
  await expect(back).toBeDisabled();
  for (let i = 0; i < 7 && (await on.isEnabled()); i++) {
    await on.click();
    await page.waitForTimeout(150);
  }
  await expect(on).toBeDisabled();
  const { x, width } = (await last.boundingBox())!;
  expect(x).toBeGreaterThanOrEqual(0);
  expect(x + width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(back).toBeEnabled();
});
