import { expect, type Page, test } from "@playwright/test";
import { strToU8 } from "fflate";
import { problems } from "./contrast";

// The server is the real one. Only the AI behind it is a pretend one: see scripts/stand-in.mjs.
test.setTimeout(240_000);
test.use({ actionTimeout: 15_000 });

const TEXT = "The dam was build in 1957. SECRETWORD stays as it is. We was there at sunrise.";
async function logIn(page: Page) {
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.getByRole("link", { name: "Asha Rao" }).click();
  await expect(page.getByRole("button", { name: "Your account, Asha Rao" })).toBeVisible();
}
const write = (page: Page, text: string) => page.getByLabel("Upload a file").setInputFiles({ name: "mine.txt", mimeType: "text/plain", buffer: Buffer.from(strToU8(text)) });
const opener = (page: Page) => page.getByRole("button", { name: "Suggest clearer wording" });
const box = (page: Page) => page.getByRole("textbox", { name: "Your text" });

test("a passage goes only when its button is pressed, and nothing changes until Use", async ({ page, baseURL }) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.goto("/#/tools/writing");
  await logIn(page);
  await expect(page).toHaveURL(/tools\/writing$/);
  await write(page, TEXT);
  await opener(page).click();
  const window = page.getByRole("dialog", { name: "Send this passage to an AI?" });
  await expect(window.getByRole("region", { name: "What is sent" }).locator("pre")).toHaveText(TEXT.replaceAll(". ", ".\n"));
  await expect(window).toContainText("to OpenAI, without your name");
  await expect(window).toContainText("check your course's rules first");
  await page.keyboard.press("Escape");
  await expect(opener(page)).toBeFocused();
  await opener(page).click();
  await window.getByRole("button", { name: "Cancel" }).click();
  expect(sent.filter((s) => s.includes("SECRETWORD"))).toEqual([]);

  await opener(page).click();
  await window.getByRole("button", { name: "Send this passage" }).click();
  const found = page.getByRole("region", { name: "Suggestions for clearer wording" });
  await expect(found).toContainText("2 suggestions");
  await expect(found).toContainText("19 of 20 left today");
  expect(sent.filter((s) => s.includes("SECRETWORD"))).toEqual([`POST ${baseURL}/api/wording ${JSON.stringify({ sentences: TEXT.split(/(?<=\.) /), english: "Indian" })}`]);
  await expect(box(page)).toHaveText(TEXT);
  await found.getByRole("button", { name: "Use: We were there at sunrise." }).click();
  await expect(box(page)).toHaveText(TEXT.replace("We was", "We were"));
  await found.getByRole("button", { name: /^Keep mine/ }).click();
  await expect(box(page)).toHaveText(TEXT.replace("We was", "We were"));
  await expect(found).toContainText("No suggestions left to look at");
  expect(sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`) && !s.startsWith(`POST ${baseURL}/api/`) && !s.startsWith("GET edge://"))).toEqual([]);
});

test("without an account nothing can be sent, and the page says what to do", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => r.url().includes("/api/") && asked.push(r.url()));
  await page.goto("/#/tools/writing");
  await expect(opener(page)).toBeDisabled();
  await write(page, TEXT);
  await opener(page).click();
  const window = page.getByRole("dialog", { name: "Suggestions need an account" });
  await expect(window).toContainText("Copy your text first");
  await expect(window.getByRole("button", { name: /Send/ })).toHaveCount(0);
  await window.getByRole("button", { name: "Back to my text" }).click();
  await expect(box(page)).toHaveText(TEXT);
  expect(asked).toEqual([]);
});

test("what goes wrong is said, and the text stays as it was", async ({ page }) => {
  await page.goto("/#/tools/writing");
  await logIn(page);
  for (const [word, says] of [["CREDITGONE", "no more suggestions this month"], ["AIDOWN", "No suggestions came back"], ["NONSENSE", "No suggestions came back"], ["TOOFEW", "No suggestions came back"]]) {
    await write(page, `One ${word}. Two.`);
    await expect(box(page)).toHaveText(`One ${word}. Two.`);
    await opener(page).click();
    await page.getByRole("button", { name: "Send this passage" }).click();
    await expect(page.getByRole("alert").filter({ hasText: says })).toBeVisible();
    await expect(box(page)).toHaveText(`One ${word}. Two.`);
  }
  await write(page, "word ".repeat(600));
  await opener(page).click();
  await expect(page.getByRole("dialog")).toContainText("This is 600 words. At most 500 words");
  await expect(page.getByRole("button", { name: "Send this passage" })).toHaveCount(0);
});

for (const theme of ["light", "dark", "glow"]) test(`the suggestions can be read by everyone, ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
  await page.goto("/#/tools/writing");
  await logIn(page);
  await write(page, `${TEXT} Write to asha@school.edu.`);
  for (const width of [1280, 590, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await opener(page).click();
    await expect(page.getByText("Holds an email address")).toBeVisible();
    expect(await problems(page), `window at ${width}`).toEqual([]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ai-${theme}-${width}.png` });
    await page.getByRole("button", { name: "Send this passage" }).click();
    await expect(page.getByRole("region", { name: "Suggestions for clearer wording" })).toContainText("2 suggestions");
    expect(await problems(page), `suggestions at ${width}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/ai-${theme}-${width}-found.png`, fullPage: true });
  }
});
