import AxeBuilder from "@axe-core/playwright";
import { strToU8, zipSync } from "fflate";
import { type Browser, expect, type Page, test } from "@playwright/test";

// The accounts server of these tests is the real one, on a database in memory. Only Google and
// GitHub are stood in for, by a page with two invented people: see scripts/stand-in.mjs.

const problems = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`);

async function signIn(page: Page, company: string, who: string) {
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: `Continue with ${company}` }).click();
  await page.getByRole("heading", { name: `Stand-in for ${company}` }).waitFor();
  await page.getByRole("link", { name: who }).click();
}
const mine = (page: Page, who: string) => page.getByRole("button", { name: `Your account, ${who}` });

async function onAnotherComputer(browser: Browser, baseURL: string, work: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ baseURL });
  await work(await context.newPage());
  await context.close();
}

test("a template kept in the account is on another computer too, and is gone with the account", async ({ page, browser, baseURL }) => {
  await page.goto("/#/tools/templates");
  await signIn(page, "Google", "Asha Rao");
  await expect(mine(page, "Asha Rao")).toBeVisible();
  await expect(page).toHaveURL(/\/#\/tools\/templates$/);
  await page.getByLabel("Add starter files").setInputFiles({ name: "Lab 4.py", mimeType: "text/plain", buffer: Buffer.from("def read():\n    return input()\n") });
  await page.getByRole("button", { name: "Keep in my account: Lab 4" }).click();
  await expect(page.getByText("also in your account")).toBeVisible();

  await onAnotherComputer(browser, baseURL!, async (other) => {
    await other.goto("/");
    await signIn(other, "GitHub", "Bilal Khan"); // someone else sees nothing of it
    await expect(mine(other, "Bilal Khan")).toBeVisible();
    await other.goto("/#/tools/templates");
    await expect(other.getByText(/No templates yet/)).toBeVisible();
  });
  await onAnotherComputer(browser, baseURL!, async (other) => {
    await other.goto("/#/tools/templates");
    await signIn(other, "Google", "Asha Rao");
    await expect(other.getByLabel("Name of template 1")).toHaveValue("Lab 4");
    await expect(other.getByText("from your account")).toBeVisible();
    await other.goto("/#/tools/batch");
    await other.getByLabel("Choose files").setInputFiles({ name: "class.zip", mimeType: "application/zip",
      buffer: Buffer.from(zipSync({ "one/a.py": strToU8("print(1)\n"), "two/b.py": strToU8("print(2)\n") })) });
    await other.getByLabel("Use a saved template").selectOption("Lab 4");
    await expect(other.getByText(/^Lab 4: 1 file will be left out/)).toBeVisible();
  });

  await mine(page, "Asha Rao").click();
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await expect(page.getByText("asha@school.test").last()).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  expect(file.suggestedFilename()).toBe("codedna-account.json");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("button", { name: "Delete the account" }).click();
  await expect(page.getByText("You aren't logged in.")).toBeVisible();
  await signIn(page, "Google", "Asha Rao"); // a new, empty account
  await expect(page.getByText(/None yet/)).toBeVisible();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  expect(await page.context().cookies()).toEqual([]);
});

test("a class compared by someone who is signed in sends nothing of the students anywhere", async ({ page, baseURL }) => {
  await page.goto("/");
  await signIn(page, "GitHub", "Bilal Khan");
  await expect(mine(page, "Bilal Khan")).toBeVisible();
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  const code = (n: number) => strToU8(`# MARKERCODE\ntotal = 0\nfor i in range(${n}):\n    total += i * i\nprint(total)\n`);
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "MARKERTITLE.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "MARKERNAME/MARKERFILE.py": code(5), "other/a.py": code(9), "third/b.py": code(7) })) });
  await page.getByRole("button", { name: "Compare 3 submissions" }).click();
  await page.getByRole("link", { name: /MARKERNAME/ }).first().click({ timeout: 60_000 });
  await page.getByLabel("Notes").fill("MARKERNOTE");
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("article")).toContainText("MARKERCODE");
  expect(sent.filter((s) => s.includes("MARKER"))).toEqual([]);
  expect(sent.filter((s) => !s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`))).toEqual([]);
});

test("a visitor without an account never reaches the accounts server, and gets no cookie", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url()));
  for (const path of ["/", "/#/tools/templates", "/#/tools/batch", "/#/account", "/#/privacy"]) {
    await page.goto(path);
    await page.getByRole("heading", { level: 1 }).waitFor();
  }
  await page.waitForLoadState("networkidle");
  expect(sent.filter((url) => url.includes("/api/"))).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
});

test("someone who cancels is told, and can go on", async ({ page }) => {
  await page.goto("/#/docs");
  await signIn(page, "Google", "Cancel");
  const box = page.getByRole("dialog", { name: "Welcome back" });
  await expect(box.getByRole("status")).toHaveText("You weren't signed in. Every tool works without an account.");
  await expect(page).toHaveURL(/\/#\/docs$/);
  await box.getByRole("button", { name: "Continue without an account" }).click();
  await expect(box).toBeHidden();
});

test("the tools work while the accounts server is down", async ({ page }) => {
  await page.goto("/#/tools/templates");
  await signIn(page, "Google", "Asha Rao");
  await expect(mine(page, "Asha Rao")).toBeVisible();
  await page.request.get("/stand-in/broken?now=yes");
  try {
    await page.reload();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
    await page.goto("/#/tools/similarity");
    await page.getByRole("button", { name: "Use an example" }).click();
    await page.getByRole("button", { name: "Compare" }).click();
    await page.getByRole("img", { name: /^Similarity/ }).waitFor({ timeout: 60_000 });
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText(/Programs you typed or pasted here will be gone/)).toBeVisible();
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(page.getByText("Signing in isn't working right now. Every tool still works.")).toBeVisible();
  } finally {
    await page.request.get("/stand-in/broken?now=no");
  }
});

for (const theme of ["light", "dark", "glow"])
  test(`the account pages are accessible and fit every size, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
    const broken: string[] = [];
    page.on("console", (m) => /security policy/i.test(m.text()) && broken.push(m.text()));
    await page.goto("/#/tools/templates");
    await signIn(page, "GitHub", "Bilal Khan");
    await page.getByLabel("Add starter files").setInputFiles({ name: "Lab 4.py", mimeType: "text/plain", buffer: Buffer.from("x = 1\n") });
    await page.getByRole("button", { name: "Keep in my account: Lab 4" }).click();
    await expect(page.getByText("also in your account")).toBeVisible();
    expect(await problems(page), "templates").toEqual([]);
    await page.goto("/#/account");
    await page.getByText("1 of 20.").waitFor();
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(mine(page, "Bilal Khan")).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width)).toBe(true);
      await mine(page, "Bilal Khan").click();
      await expect(page.locator(".mine-menu").getByRole("button", { name: "Log out" })).toBeInViewport({ ratio: 1 });
      if (width !== 768) expect(await problems(page), `the menu at ${width}`).toEqual([]);
      await page.keyboard.press("Escape");
    }
    await mine(page, "Bilal Khan").hover(); // the letter stays readable under the mouse
    const [letter, behind] = await mine(page, "Bilal Khan").evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
    expect(letter).toBe({ light: "rgb(255, 255, 255)", dark: "rgb(22, 10, 51)", glow: "rgb(22, 10, 51)" }[theme]);
    expect(behind).not.toBe(letter);
    await page.getByRole("button", { name: "Delete my account" }).click();
    expect(await problems(page), "asking before deleting").toEqual([]);
    await page.getByRole("button", { name: "Delete the account" }).click();
    await expect(page.getByText("You aren't logged in.")).toBeVisible();
    expect(await problems(page), "signed out").toEqual([]);
    expect(broken).toEqual([]);
  });
