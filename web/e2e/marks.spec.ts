import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { problems } from "./contrast";

test.setTimeout(240_000);
test.use({ actionTimeout: 15_000 });

const programs = [
  "n = int(input())\nprint(sum(range(n + 1)))\n", "total = 0\nfor i in range(int(input()) + 1):\n    total += i\nprint(total)\n", "print(int(input()) * 2)\n",
];
/** As Moodle hands them out: Asha's number is 101. */
const moodleZip = Buffer.from(zipSync(Object.fromEntries(["Asha Das_101", "Bilal Khan_102", "Zoya_103"].map((s, i) => [`${s}_assignsubmission_file/main.py`, strToU8(programs[i])]))));
const WORKSHEET = '\uFEFFIdentifier,"Full name",Status,Grade,"Maximum grade","Grade can be changed","Last modified (submission)","Last modified (grade)","Feedback comments"\n' +
  '"Participant 101","Asha Das",Submitted,,10.00,Yes,"Monday, 28 December 2026, 9:01 AM",-,\n' +
  '"Participant 102","Bilal Khan",Submitted,,10.00,Yes,-,-,"<p>old, ""kept""</p>"\n' +
  '"Participant 109","Zoya N.",Submitted,,10.00,Yes,-,-,\n';

async function newClass(page: Page, name: string) {
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: `${name}.zip`, mimeType: "application/zip", buffer: moodleZip });
  await page.getByRole("button", { name: "Compare 3 submissions" }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("tab", { name: "Marks" }).click();
}
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const total = (page: Page) => page.locator(".student-mark .mark-total");
const saved = async (page: Page, click: () => Promise<unknown>) => {
  const [file] = await Promise.all([page.waitForEvent("download"), click()]);
  return { name: file.suggestedFilename(), text: readFileSync((await file.path())!, "utf8") };
};

test("parts, marks and comments are kept, and go into Moodle's own worksheet", async ({ page, baseURL }) => {
  const sent: string[] = [];
  page.context().on("request", (r) => sent.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await newClass(page, "Lab 3");
  await expect(button(page, "Mark")).toBeDisabled();
  await button(page, "Levels").click();
  await page.getByLabel("Name of the part").fill("Style");
  await button(page, "A number I type").click();
  await page.getByLabel("Name of the part").nth(1).fill("Talk");
  await page.getByLabel("Points for Talk").fill("15");
  await expect(page.getByText("Out of 20")).toBeVisible();

  await button(page, "Mark").click();
  await expect(page.getByLabel("Student", { exact: true })).toHaveValue("0");
  await expect(page.locator(".programs.one")).toContainText("sum(range(n + 1))");
  await page.getByRole("radio", { name: /Good/ }).check();
  await expect(total(page)).toContainText("5 of 20 so far");
  await page.getByLabel("Talk", { exact: true }).fill("16");
  await expect(page.getByRole("alert")).toContainText("from 0 to 15");
  await page.getByLabel("Talk", { exact: true }).fill("7,5");
  await expect(total(page)).toHaveText("12.5 of 20");
  await page.getByRole("textbox", { name: "Comment" }).fill("SECRETNOTE: if a < b\nname things");
  await button(page, "Save this comment to use it again").click();
  await expect(page.getByText("1 of 3 marked")).toBeVisible();

  await button(page, "Next student").click();
  await page.getByRole("radio", { name: /Poor/ }).check();
  await page.getByLabel("Talk", { exact: true }).fill("15");
  await button(page, /^SECRETNOTE/).click();
  await expect(page.getByRole("textbox", { name: "Comment" })).toHaveValue("SECRETNOTE: if a < b\nname things");
  await page.reload(); // at once, before typing has settled
  await page.getByRole("tab", { name: "Marks" }).click();
  await expect(page.getByText("2 of 3 marked")).toBeVisible();
  await button(page, "Whole class").click();
  await expect(page.getByRole("row", { name: /Bilal Khan/ })).toContainText("SECRETNOTE");
  await expect(page.getByRole("row", { name: /Bilal Khan/ })).toContainText("16");

  await button(page, "Take them away").click();
  const own = await saved(page, () => button(page, "Save the spreadsheet").click());
  expect(own.name).toBe("Lab 3 marks.csv");
  expect(own.text).toContain('Asha Das,5,7.5,12.5,20,Yes,"SECRETNOTE');
  await button(page, "Moodle").click();
  await page.getByLabel("Add the grading worksheet").setInputFiles({ name: "Grades.csv", mimeType: "text/csv", buffer: Buffer.from(WORKSHEET) });
  await expect(page.getByText("2 of 3 students found.")).toBeVisible();
  await expect(page.getByText("In Moodle this assignment is out of 10, and here it is out of 20.")).toBeVisible();
  await page.locator(".to-choose").getByLabel("Zoya").selectOption({ label: "Zoya N. (109)" });
  await expect(page.getByText("3 of 3 students found.")).toBeVisible();
  await expect(page.getByText(/1 student without a complete mark/)).toBeVisible();
  const filled = await saved(page, () => button(page, "Save the filled file").click());
  expect(filled.name).toBe("Grades with marks.csv");
  const comment = "SECRETNOTE: if a &lt; b<br>name things";
  expect(filled.text).toBe(WORKSHEET.replace("Asha Das\",Submitted,,", "Asha Das\",Submitted,6.25,").replace("9:01 AM\",-,\n", `9:01 AM",-,${comment}\n`)
    .replace("Bilal Khan\",Submitted,,", "Bilal Khan\",Submitted,8,").replace('"<p>old, ""kept""</p>"', comment));
  // Edge shows its own downloads window, whose files are no concern of the site.
  const ours = sent.filter((s) => !s.startsWith("GET edge://"));
  expect(ours.filter((s) => (!s.startsWith(`GET ${baseURL}/`) && !s.startsWith(`GET blob:${baseURL}/`)) || /SECRET|Asha/.test(s))).toEqual([]);
});

test("the tests fill in their part, a typed number stays, and another class takes the parts over", async ({ page }) => {
  await newClass(page, "First");
  await button(page, "From your tests").click();
  await page.getByRole("tab", { name: "Tests" }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible();
  const panel = page.getByRole("tabpanel");
  await panel.getByRole("button", { name: "Add a test" }).click();
  await panel.getByLabel("Input of test 1").fill("4");
  await panel.getByLabel("Expected answer of test 1").fill("10");
  await panel.getByRole("button", { name: /^Run/ }).click();
  await expect(panel.getByText(/passed/i).first()).toBeVisible({ timeout: 120_000 });
  await page.getByRole("tab", { name: "Marks" }).click();
  await button(page, "Whole class").click();
  await expect(page.getByRole("row", { name: /Asha Das/ })).toContainText("10");
  await expect(page.getByRole("row", { name: /Zoya/ })).toContainText("0");
  await button(page, "Zoya").click();
  await expect(page.getByText(/0 of 1 tests passed/)).toBeVisible();
  await page.getByLabel("Tests", { exact: true }).fill("3");
  await expect(page.getByText(/Typed by you/)).toBeVisible();
  await expect(total(page)).toHaveText("3 of 10");
  await button(page, "Parts of the mark").click();
  await button(page, "Remove Tests").click();
  await expect(page.getByText(/1 student already has a value/).last()).toBeVisible();
  await button(page, "Keep it").click();

  await newClass(page, "Second");
  await page.getByLabel(/Or use the parts of/).selectOption({ label: "First" });
  await expect(page.getByLabel("Name of the part")).toHaveValue("Tests");
});

test("a Canvas download of essays: two files are one student, and the gradebook gets the marks", async ({ page }) => {
  const essay = (n: number) => strToU8(["I spent the summer mending bicycles with my aunt, who counts every spoke aloud.", "Chess taught me to lose in public, which is a skill that no school offers.", "Our kitchen has one window, and through it I watched a stubborn lemon tree grow."][n]);
  const zip = Buffer.from(zipSync({ "dasasha_501_9001_one.txt": essay(0), "dasasha_501_9002_two.txt": essay(1), "khanbilal_LATE_502_9003_one.txt": essay(2) }));
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Essays.zip", mimeType: "application/zip", buffer: zip });
  await page.getByRole("button", { name: "Compare 2 submissions" }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible({ timeout: 90_000 });
  await page.getByRole("tab", { name: "Marks" }).click();
  await expect(button(page, "From your tests")).toHaveCount(0); // essays can't be run
  await button(page, "A number I type").click();
  await page.getByLabel("Name of the part").fill("Essay");
  await button(page, "Mark").click();
  await expect(page.locator(".programs.one")).toContainText("lose in public");
  await page.getByLabel("Essay", { exact: true }).fill("4.5");
  await button(page, "Next student").click();
  await page.getByLabel("Essay", { exact: true }).fill("0");
  await expect(page.getByText("2 of 2 marked")).toBeVisible();
  await button(page, "Take them away").click();
  await button(page, "Canvas").click();
  const book = 'Student,ID,SIS Login ID,Section,Essay 1 (88),Essay 2 (99),Final Score\r\n    Points Possible,,,,5,5,(read only)\r\n"Das, Asha",501,asha,A,3,,60\r\n"Khan, Bilal",502,bilal,A,2,,40\r\n';
  await page.getByLabel("Add the gradebook file").setInputFiles({ name: "Grades.csv", mimeType: "text/csv", buffer: Buffer.from(book) });
  await page.getByLabel("Which assignment are these marks for?").selectOption("Essay 2");
  await expect(page.getByText("2 of 2 students found.")).toBeVisible();
  const filled = await saved(page, () => button(page, "Save the filled file").click());
  expect(filled.text).toBe(book.replace("A,3,,60", "A,3,4.5,60").replace("A,2,,40", "A,2,0,40"));
});

for (const theme of ["light", "dark", "glow"]) test(`the marks can be read by everyone, ${theme}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((t) => localStorage.setItem("codedna-theme", t), theme);
  await page.goto("/#/class/sample");
  await page.getByRole("tab", { name: "Marks" }).click();
  await button(page, "From your tests").click();
  await button(page, "Levels").click();
  await page.getByLabel("Name of the part").nth(1).fill("Style");
  for (const [mode, width] of [["Parts of the mark", 1280], ["Mark", 1280], ["Whole class", 1280], ["Take them away", 1280], ["Parts of the mark", 390], ["Mark", 590], ["Mark", 390], ["Take them away", 390]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await button(page, mode).click();
    if (mode === "Take them away") await button(page, "Canvas").click();
    expect(await problems(page), `${mode} at ${width}`).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${mode} at ${width}`).toBeLessThanOrEqual(0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${theme}-${mode.slice(0, 5)}-${width}.png`, fullPage: true });
  }
});
