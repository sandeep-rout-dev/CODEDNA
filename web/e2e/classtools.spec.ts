import { expect, test, type Page } from "@playwright/test";

/** Records anything the security policy blocks. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { broken: string[] }).broken = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as unknown as { broken: string[] }).broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return () => page.evaluate(() => (window as unknown as { broken: string[] }).broken);
}

test("the Copy Graph draws the sample's groups, and a link opens its pair", async ({ page }) => {
  const broken = await watch(page);
  await page.goto("/#/tools/graph");
  await expect(page.getByLabel("Class")).toHaveValue("sample");
  const picture = page.getByRole("img", { name: /A graph of \d+ groups?/ });
  await expect(picture).toBeVisible();
  const painted = () => picture.evaluate((box) => [...box.querySelectorAll("canvas")].some((c) => {
    const { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    return data.some((v, i) => i % 4 === 3 && v > 0);
  }));
  await expect.poll(painted).toBe(true);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Fit" }).click();
  await expect(page.getByRole("group", { name: "Submission times of group 1" })).toBeVisible();
  await page.getByRole("link", { name: "asha and bilal" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "asha and bilal" })).toBeVisible();
  expect(await broken()).toEqual([]);
});

test("the heatmap opens a pair by pointer and by keyboard", async ({ page }) => {
  await page.goto("/#/class/sample");
  const map = page.getByRole("application", { name: /Class heatmap of 16 students/ });
  await map.focus();
  await page.keyboard.press("ArrowRight");
  await expect(map.getByRole("status")).toContainText(" and ");
  const byKey = await map.getByRole("status").innerText();
  const box = (await map.locator("canvas").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + 5);
  await expect(map.getByRole("status")).not.toHaveText(byKey); // it names the pair under the mouse now
  const named = (await map.getByRole("status").innerText()).split(", score")[0];
  await page.mouse.click(box.x + box.width * 0.9, box.y + 5);
  await page.waitForURL(/\/pair\/\d+$/);
  await page.getByRole("heading", { name: "Why these two?" }).waitFor();
  const heading = (await page.getByRole("heading", { level: 1 }).innerText()).split(" and ").sort();
  expect(heading).toEqual(named.split(" and ").sort());
});

test("a template removes its lines from the preview", async ({ page }) => {
  await page.goto("/#/tools/templates");
  await page.getByLabel("Add starter files").setInputFiles({
    name: "starter.py", mimeType: "text/plain", buffer: Buffer.from("def read():\n    return [int(x) for x in input().split()]\n") });
  await page.getByRole("textbox", { name: "One student's program" }).click();
  await page.keyboard.insertText("def read():\n    return [int(x) for x in input().split()]\n\nmarks = read()\nprint(max(marks))\n");
  await page.getByRole("button", { name: "Show what it removes" }).click();
  await expect(page.getByText("2 of 4 lines of code come from the template and are left out.")).toBeVisible({ timeout: 60_000 });
  await page.reload();
  await expect(page.getByLabel("Name of template 1")).toHaveValue("starter");
});

test("two files are explained with the real engine", async ({ page }) => {
  await page.goto("/#/tools/explain");
  await page.getByRole("button", { name: "Two files" }).click();
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByRole("button", { name: "Explain", exact: true }).click();
  await page.getByRole("button", { name: /Show in the code/ }).first().click({ timeout: 60_000 });
  await expect(page.locator(".cm-line.active").first()).toBeVisible();
});

test("a class of 400 opens its heatmap and its graph quickly", async ({ page }) => {
  await page.goto("/#/tools/batch");
  await page.getByRole("heading", { name: "Saved classes" }).waitFor();
  await page.evaluate(async () => {
    const names = Array.from({ length: 400 }, (_, i) => `student${i}`);
    const pairs = names.flatMap((a, i) => names.slice(i + 1).map((b, j) => ({
      a, b, score: (i >> 2) === ((i + 1 + j) >> 2) ? 0.9 : ((i * 7 + j * 13) % 29) / 100, standout: 0, percentile: 0, review: false })));
    const clusters = Array.from({ length: 100 }, (_, i) => names.slice(i * 4, i * 4 + 4));
    const groups = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [(0.3 + 0.05 * i).toFixed(2), clusters]));
    const result = { engineVersion: "0.2.0", analysed: names, failed: {}, totalPairs: pairs.length, compared: pairs.length,
                     method: "all pairs", pairs, groups, details: {} };
    const submissions = names.map((name) => ({ name, files: [{ path: "a.py", text: "x = 1\n" }], submittedAt: null }));
    const now = new Date().toISOString();
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const asked = indexedDB.open("codedna");
      asked.onsuccess = () => resolve(asked.result);
      asked.onerror = () => reject(asked.error);
    });
    const tx = db.transaction(["classes", "info"], "readwrite");
    tx.objectStore("classes").put({ id: "big", submissions, starter: [], result, comparedAt: now });
    tx.objectStore("info").put({ id: "big", title: "Big", createdAt: now, changedAt: now, backedUpAt: now, count: 400 });
    await new Promise((done) => (tx.oncomplete = done));
    db.close();
  });
  const time = async (hash: string, ready: () => Promise<unknown>) => {
    const started = Date.now();
    await page.evaluate((h) => void (location.hash = h), hash);
    await ready();
    return Date.now() - started;
  };
  const heat = await time("#/class/big", () => page.getByRole("application", { name: /400 students/ }).waitFor());
  const graph = await time("#/tools/graph/big", () => page.getByRole("img", { name: /A graph of 100 groups/ }).waitFor());
  console.log(`400 students: class page with heatmap ${heat} ms, graph ${graph} ms`);
  expect(heat).toBeLessThan(2500);
  expect(graph).toBeLessThan(4000);
});
