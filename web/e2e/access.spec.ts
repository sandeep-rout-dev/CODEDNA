import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { classZip } from "./example";

/** The drawings are left out meanwhile: axe can't judge words that lie over a picture, and would say nothing about them. */
async function problems(page: Page) {
  const drawings = (show: boolean) => page.evaluate((shown) => {
    for (const e of document.querySelectorAll<HTMLElement>(".strand, .flood, .page-strand, .lying canvas")) shown ? e.style.removeProperty("display") : e.style.setProperty("display", "none", "important");
  }, show);
  await drawings(false);
  const { violations, incomplete } = await new AxeBuilder({ page }).analyze();
  const undecided = await page.evaluate((all) => all.filter((target) => document.querySelector(target)?.closest(".site-head, .tool-head, nav.tools, .hero")),
    incomplete.filter((v) => v.id === "color-contrast").flatMap((v) => v.nodes.map((n) => String(n.target[0]))));
  await drawings(true);
  return [...violations.map((v) => `${v.impact} ${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target).join(" | ")}`), ...undecided.map((target) => `contrast not decided: ${target}`)];
}

test.setTimeout(240_000);

for (const theme of ["light", "dark", "glow"])
  test(`no accessibility problem on any page, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
    const check = async (hash: string, ready: () => Promise<unknown>) => {
      await page.goto(`/#${hash}`);
      await ready();
      expect(await problems(page), hash).toEqual([]);
    };
    await check("/", () => page.getByRole("heading", { name: "Seven tools, one engine" }).waitFor());
    await page.getByRole("button", { name: "Tools", exact: true }).click();
    expect(await problems(page), "the Tools menu").toEqual([]);
    await page.getByRole("button", { name: "Log in" }).click();
    expect(await problems(page), "logging in").toEqual([]);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Change the code" }).click();
    await page.getByRole("textbox", { name: "Program A" }).waitFor();
    expect(await problems(page), "the demo, once it is used").toEqual([]);
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Menu" }).click();
    expect(await problems(page), "the menu on a phone").toEqual([]);
    await page.setViewportSize({ width, height });
    for (const path of ["/docs", "/about", "/privacy", "/tools/batch", "/tools/templates"])
      await check(path, () => page.getByRole("heading", { level: 1 }).waitFor());
    await check("/tools/graph", () => page.getByRole("img", { name: /A graph of/ }).waitFor());
    await check("/tools/tester", () => page.getByRole("table").waitFor());
    await check("/tools/explain", () => page.getByRole("heading", { name: "Why these two?" }).waitFor());
    await check("/tools/cross-language", () => page.getByRole("textbox", { name: "Program A" }).waitFor());
    await page.getByRole("button", { name: "Use an example" }).click();
    await page.getByRole("button", { name: "Compare" }).click();
    await page.getByRole("img", { name: /^Similarity/ }).waitFor({ timeout: 60_000 });
    expect(await problems(page), "a comparison").toEqual([]);
    await check("/benchmarks", () => page.getByRole("table").first().waitFor());
    await check("/class/sample", () => page.getByRole("tabpanel").waitFor());
    for (const tab of [/All pairs/, "Groups", /Skipped/, "Tests"]) {
      await page.getByRole("tab", { name: tab }).click();
      expect(await problems(page), String(tab)).toEqual([]);
    }
    await page.getByRole("button", { name: "omar" }).click();
    await page.getByRole("button", { name: "Make inputs for me" }).click();
    expect(await problems(page), "a student's tests, and making inputs").toEqual([]);
    await check("/class/sample/pair/1", () => page.getByRole("heading", { name: "Why these two?" }).waitFor());
    await page.getByRole("button", { name: "Match 1" }).first().click();
    expect(await problems(page), "a selected match").toEqual([]);
    await check("/class/sample/pair/1/report", () => page.getByRole("heading", { name: "Why these two?" }).waitFor());
    await check("/new", () => page.getByLabel("Class name").waitFor());
    await page.getByLabel("Choose files").setInputFiles({ name: "Lab 4.zip", mimeType: "application/zip", buffer: classZip() });
    await page.getByLabel("Name of submission 2").fill("asha");
    await page.getByText("Another submission has this name").first().waitFor();
    expect(await problems(page), "new class with a problem").toEqual([]);
  });

/** Press Tab until something with this name has the focus. */
async function tabTo(page: Page, name: RegExp) {
  // Safari's Tab passes over links unless the person turns that on (or holds Option), so there
  // a link is given the focus directly. Everything else must be reached with Tab.
  if (page.context().browser()!.browserType().name() === "webkit") {
    const link = page.getByRole("link", { name }).first();
    if (await link.count()) return link.focus();
  }
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el?.getAttribute("aria-label") ?? (el as HTMLInputElement)?.labels?.[0]?.textContent ?? el?.textContent ?? "";
    });
    if (name.test(focused.trim())) return;
  }
  throw new Error(`${name} can't be reached with Tab`);
}

test("the journey works by keyboard alone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await tabTo(page, /^Check a class$/);
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Batch Check" }).waitFor();
  await tabTo(page, /^Try a sample class$/);
  await page.keyboard.press("Enter");
  await page.getByRole("tabpanel").waitFor();
  await tabTo(page, /^To review/);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /All pairs/ })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await tabTo(page, /^asha and bilal$/);
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Why these two?" }).waitFor();
  await tabTo(page, /^Not looked at$/);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Follow up" })).toBeChecked();
  await tabTo(page, /^Match 1$/);
  await page.keyboard.press("Enter");
  await expect(page.locator(".line.active").first()).toBeVisible();
});

test("tests can be written, run and read by keyboard alone", async ({ page }) => {
  await page.goto("/#/class/sample");
  await page.getByRole("tabpanel").waitFor();
  await tabTo(page, /^To review/);
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Tests" })).toHaveAttribute("aria-selected", "true");
  await tabTo(page, /^Add a test$/);
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Input of test 5")).toBeFocused();
  await page.keyboard.type("10 20");
  await tabTo(page, /^Run tests$/);
  await page.keyboard.press("Enter");
  // the sample's ready results stay until the new ones arrive
  await expect(page.getByText("The tests have changed since this run")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByText("8 run · 9 not run")).toBeVisible();
  await tabTo(page, /^priya$/);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "What priya's program did" })).toContainText("Test 5");
});

test("text kept for screen readers is really there, not removed", async ({ page }) => {
  await page.goto("/#/tools/tester");
  await page.getByRole("table").waitFor();
  const hidden = await page.locator(".sr-text").evaluateAll((all) => all.map((e) => getComputedStyle(e).display));
  expect(hidden.length).toBeGreaterThan(20);
  expect(hidden).not.toContain("none");
});

test("Tab goes through the code editors to Compare, and never gets stuck", async ({ page }) => {
  await page.goto("/#/tools/similarity");
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByRole("textbox", { name: "Program A" }).focus();
  await tabTo(page, /^Compare$/);
});
