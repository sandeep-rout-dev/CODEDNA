import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { problems } from "./contrast";

test.setTimeout(240_000);
test.use({ actionTimeout: 15_000 });

const program = (own: string) => strToU8(`import math\n# written by asha in room 7\nn = float(input())\nguess = n / 2\nwhile abs(guess * guess - n) > 0.00001:\n    guess = (guess + n / guess) / 2  # SECRETNOTE\nprint("Root for Asha: \\"" + str(guess))\n${own}\n`);
const zip = Buffer.from(zipSync({ "Asha Das/main.py": program("print(math.floor(guess))"), "Bilal Khan/main.py": program("print(round(guess, 3))"), "Zoya/main.py": strToU8("words = input().split()\nprint(len(set(words)))\n") }));

/** GitHub is played by the test: nothing real is asked. */
async function start(page: Page) {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${JSON.stringify(r.headers().referer ?? "")} ${r.postData() ?? ""}`));
  await page.context().route("https://github.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>GitHub</title>" }));
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Roots.zip", mimeType: "application/zip", buffer: zip });
  await page.getByRole("button", { name: "Compare 3 submissions" }).click();
  await page.getByRole("link", { name: /Asha Das and Bilal Khan/ }).first().click({ timeout: 90_000 });
  return sent;
}
const outside = (sent: string[], baseURL: string) => sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`) && !s.startsWith("GET edge://"));

test("only the lines in the window go to GitHub, and only when its button is pressed", async ({ page, baseURL }) => {
  const sent = await start(page);
  const opener = page.getByRole("button", { name: "Find on GitHub: Asha Das's lines" });
  await opener.hover();
  await opener.click();
  const window = page.getByRole("dialog", { name: "Look for these lines in public code?" });
  const shown = window.getByRole("region", { name: "What is sent" }).locator("pre");
  await expect(shown).toContainText('"while abs(guess * guess - n) > 0.00001:"');
  await expect(window.getByRole("checkbox", { name: /Root for Asha/ })).not.toBeChecked();
  await expect(window.getByText("May hold the student's name").first()).toBeVisible();
  await expect(window).not.toContainText("SECRETNOTE");
  await page.keyboard.press("Escape");
  await expect(window).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await window.getByRole("button", { name: "Cancel" }).click();
  await opener.click();
  await window.getByRole("button", { name: "Send and open GitHub" }).hover();
  await page.waitForTimeout(1000);
  expect(outside(sent, baseURL!)).toEqual([]); // looking, closing and pointing send nothing

  const search = await shown.innerText();
  const [tab] = await Promise.all([page.context().waitForEvent("page"), window.getByRole("button", { name: "Send and open GitHub" }).click()]);
  await tab.waitForURL("https://github.com/**");
  expect(new URL(tab.url()).searchParams.get("q")).toBe(search);
  expect(await tab.evaluate(() => [globalThis.opener, document.referrer])).toEqual([null, ""]);
  const gone = outside(sent, baseURL!);
  expect(gone.every((s) => s.startsWith("GET https://github.com/") && s.includes(' "" '))).toBe(true);
  expect(gone.join()).not.toMatch(/asha|SECRET|Roots/i);
  await expect(window).toHaveCount(0);
});

test("at most three lines, chosen by keyboard too, and none means nothing to send", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Find on GitHub: Bilal Khan's lines" }).click();
  const window = page.getByRole("dialog");
  for (const box of await window.getByRole("checkbox", { checked: true }).all().then((all) => all.reverse())) await box.uncheck();
  await expect(window.getByRole("button", { name: "Send and open GitHub" })).toBeDisabled();
  const boxes = window.getByRole("checkbox");
  await window.locator("summary").click();
  for (let i = 0; i < 3; i++) {
    await boxes.nth(i).focus();
    await page.keyboard.press("Space");
  }
  await expect(window.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await expect(boxes.nth(3)).toBeDisabled();
});

for (const theme of ["light", "dark", "glow"]) test(`the window can be read by everyone, ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
  await page.goto("/#/class/sample/pair/0");
  for (const width of [1280, 590, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.getByRole("button", { name: /^Find on GitHub/ }).first().click();
    expect(await problems(page), String(width)).toEqual([]);
    expect(await page.evaluate(() => document.querySelector("dialog[open]")!.scrollWidth - document.querySelector("dialog[open]")!.clientWidth)).toBeLessThanOrEqual(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/gh-${theme}-${width}.png` });
    await page.keyboard.press("Escape");
  }
  expect(await problems(page)).toEqual([]);
  if (process.env.SHOTS) await page.locator(".programs").screenshot({ path: `${process.env.SHOTS}/gh-${theme}-code.png` });
});
