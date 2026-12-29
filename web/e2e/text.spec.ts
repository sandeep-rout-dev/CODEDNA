import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { problems } from "./contrast";

test.setTimeout(240_000);

const RIVER = "The river rises in the hills of the interior and runs for almost nine hundred kilometres before it meets the sea. " +
  "Every summer the monsoon fills it, and the great dam near the old town holds back enough water for the farms on both banks.";
const word = (...paragraphs: string[]) => Buffer.from(zipSync({
  "[Content_Types].xml": strToU8("<Types/>"),
  "word/document.xml": strToU8(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`),
}));
const own = [
  "I spent the summer mending bicycles with my aunt, who counts every spoke aloud and never writes anything down in her blue notebook.",
  "Chess taught me to lose in public, which is a skill that no school offers but every job seems to want from the very first day.",
  "Our kitchen has one window. Through it I have watched three governments, two cricket teams and a stubborn lemon tree grow old together.",
  "When the power fails, the whole lane comes outside, and for an hour nobody is a stranger, not even the man who sells insurance.",
];
const classOf = (extra: Record<string, Uint8Array>) => Buffer.from(zipSync({
  ...Object.fromEntries(own.map((t, i) => [`essays/student${i + 1}/essay.txt`, strToU8(t)])), ...extra,
}));

/** Everything the page asks for, and every break of the security policy. */
async function watch(page: Page) {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.addInitScript(() => {
    (window as unknown as { broken: string[] }).broken = [];
    document.addEventListener("securitypolicyviolation", (e) => (window as unknown as { broken: string[] }).broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return { sent, broken: () => page.evaluate(() => (window as unknown as { broken: string[] }).broken) };
}
const alone = (sent: string[], baseURL: string) => sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`));

test("a Word file and a PDF are read and compared here, and nothing is sent", async ({ page, baseURL }) => {
  const seen = await watch(page);
  await page.goto("/#/tools/text");
  await page.getByLabel("Upload files").setInputFiles([
    { name: "SECRETNAME.docx", mimeType: "application/zip", buffer: word("A report by SECRETWRITER", RIVER) },
    { name: "river.pdf", mimeType: "application/pdf", buffer: readFileSync("e2e/files/river.pdf") },
  ]);
  const second = page.getByRole("textbox", { name: "Text B" });
  await expect(second).toHaveValue(/holds back enough water for the farms on both banks\. In winter/); // lines are joined
  expect(await second.inputValue()).not.toMatch(/Lab report|Page \d/); // what stands on every page is left out
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("img", { name: /^Similarity 0\.9\d\. 9\d% of A is also in B/ })).toBeVisible({ timeout: 60_000 });
  const marks = page.getByRole("region", { name: "Text B's text" }).locator("mark");
  expect((await marks.allInnerTexts()).join(" ").replace(/\s+/g, " ")).toBe(RIVER.slice(0, -1));
  await page.getByRole("button", { name: "Match 1" }).first().click();
  await expect(page.locator(".essay p.active")).toHaveCount(2);
  expect(seen.sent.filter((s) => /SECRET|monsoon/.test(s))).toEqual([]);
  expect(alone(seen.sent, baseURL!)).toEqual([]);
  expect(await seen.broken()).toEqual([]);
});

test("a class of essays: ranked, opened, reported, exported, and compared with last year's", async ({ page, baseURL }) => {
  const seen = await watch(page);
  const check = async (name: string, zip: Buffer, before?: () => Promise<unknown>) => {
    await page.goto("/#/tools/batch");
    await page.getByLabel("Choose files").setInputFiles({ name: `${name}.zip`, mimeType: "application/zip", buffer: zip });
    await expect(page.getByRole("button", { name: "Essays" })).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 });
    await before?.();
    await page.getByRole("button", { name: /^Compare \d+ submissions$/ }).click();
    await expect(page.getByRole("tabpanel")).toBeVisible({ timeout: 90_000 });
  };
  await check("Essays 2025", classOf({ "essays/omar/old.docx": word("From last year.", RIVER) }));
  await check("Essays 2026", classOf({
    "essays/asha/river.pdf": readFileSync("e2e/files/river.pdf"), "essays/bilal/mine.docx": word("Water in my town", RIVER, "I like it."),
    "essays/zoya/scan.pdf": readFileSync("e2e/files/scan.pdf"),
  }), () => page.getByRole("checkbox", { name: /Essays 2025/ }).check());
  await expect(page.getByRole("tab", { name: "Tests" })).toHaveCount(0);
  await page.getByRole("tab", { name: /Skipped/ }).click();
  await expect(page.getByRole("tabpanel")).toContainText("has no text in it: it may be a scan or a picture");
  await page.getByRole("tab", { name: /Earlier classes/ }).click();
  await expect(page.getByRole("link", { name: "bilal and omar (Essays 2025)" })).toBeVisible();
  await page.getByRole("tab", { name: /To review/ }).click();
  await page.getByRole("link", { name: "asha and bilal" }).click();
  await expect(page.getByText(/passage with the same words makes up/)).toBeVisible();
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("article")).toContainText("Compared by their words");
  await expect(page.getByRole("article").locator("mark").first()).toBeVisible();
  expect(seen.sent.filter((s) => /monsoon|asha|omar|Essays/.test(s))).toEqual([]);
  expect(alone(seen.sent, baseURL!)).toEqual([]);
  expect(await seen.broken()).toEqual([]);
});

test("the question everyone was given is left out", async ({ page }) => {
  const question = "Explain in your own words why the great river of our state matters so much to the farmers who live and work on both of its banks.";
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "c.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(Object.fromEntries(own.map((t, i) => [`s${i}/a.txt`, strToU8(`${question}\n${t}`)])))) });
  await page.getByLabel(/^Text everyone was given/).setInputFiles({ name: "q.docx", mimeType: "application/zip", buffer: word(question) });
  await expect(page.getByText(/will be left out wherever students kept its words/)).toBeVisible();
  await page.getByRole("button", { name: "Compare 4 submissions" }).click();
  await page.getByRole("tab", { name: /All pairs/ }).click({ timeout: 90_000 });
  expect(new Set(await page.locator(".pairs .score span").allInnerTexts())).toEqual(new Set(["0.00"]));
});

test("mistakes are found and changed on this computer, and the checker comes only when it is wanted", async ({ page, baseURL }) => {
  const seen = await watch(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(seen.sent.filter((s) => /harper|pdf/.test(s))).toEqual([]);
  await page.goto("/#/tools/writing");
  const box = page.getByRole("textbox", { name: "Your text" });
  await box.click();
  await page.keyboard.type("SECRETWORD aside, we went to Bhubaneswar. He did not went home and I recieved a letter.");
  const list = page.getByRole("list", { name: "Found in your text" });
  await expect(list.getByRole("button", { name: "Change recieved to received" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("region", { name: "Names?" })).toContainText("Bhubaneswar");
  await list.getByRole("button", { name: "Change recieved to received" }).click();
  await expect(box).toContainText("I received a letter.");
  await box.click();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(box).toContainText("I recieved a letter.");
  await page.getByRole("button", { name: "Add it to my words" }).click();
  await expect(page.getByRole("region", { name: "Names?" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Your words (1)")).toBeVisible();
  await expect(box).not.toContainText("letter"); // the text itself is gone
  expect(seen.sent.filter((s) => /SECRETWORD|recieved|Bhubaneswar/.test(s))).toEqual([]);
  expect(alone(seen.sent, baseURL!)).toEqual([]);
  expect(await seen.broken()).toEqual([]);
});

for (const theme of ["light", "dark", "glow"])
  test(`the writing tools are accessible and fit every size, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
    const look = async (what: string) => {
      for (const width of [360, 590, 900, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${what} ${width}`).toBeLessThanOrEqual(0);
        expect(await problems(page), `${what} ${width}`).toEqual([]);
      }
    };
    await page.goto("/#/tools/text");
    await page.getByRole("button", { name: "Use an example" }).click();
    await look("texts");
    await page.getByRole("button", { name: "Compare" }).click();
    await expect(page.locator(".essay mark").first()).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(".essay mark.quoted").first()).toBeVisible();
    await look("passages");
    await page.goto("/#/tools/writing");
    await page.getByRole("button", { name: "Use an example" }).click();
    await expect(page.getByRole("list", { name: "Found in your text" })).toBeVisible({ timeout: 90_000 });
    await look("mistakes");
  });
