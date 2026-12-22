import { expect, test, type Page } from "@playwright/test";

async function watchPolicy(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { broken: string[] }).broken = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as unknown as { broken: string[] }).broken.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return () => page.evaluate(() => (window as unknown as { broken: string[] }).broken);
}

for (const [path, linked] of [["/tools/similarity", false], ["/tools/cross-language", true]] as const)
  test(`${path} compares its example with the real engine`, async ({ page }) => {
    const broken = await watchPolicy(page);
    await page.goto(`/#${path}`);
    await page.getByRole("button", { name: "Use an example" }).click();
    await page.getByRole("button", { name: "Compare" }).click();
    const rings = page.getByRole("img", { name: /^Similarity \d\.\d\d\. Structure \d\.\d\d, token order \d\.\d\d, behaviour not tested\.$/ });
    await expect(rings).toBeVisible({ timeout: 60_000 });
    const score = Number((await rings.getAttribute("aria-label"))!.match(/^Similarity (\d\.\d\d)/)![1]);
    expect(score).toBeGreaterThan(0.5);
    if (linked) await expect(page.getByRole("list", { name: "Linked blocks" }).getByRole("listitem").first()).toBeVisible();
    await page.getByRole("group", { name: "Matches in Program A" }).getByRole("button").first().click();
    await expect(page.locator(".cm-line.active").first()).toBeVisible();
    expect(await broken()).toEqual([]);
  });

test("a program in the wrong language is pointed out", async ({ page }) => {
  await page.goto("/#/tools/similarity");
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByLabel("Language of program B").selectOption("Java");
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByText(/Parts of this program don't read as Java/)).toBeVisible({ timeout: 60_000 });
});

test("typing code finds its language and enables Compare", async ({ page }) => {
  await page.goto("/#/tools/similarity");
  await page.getByRole("textbox", { name: "Program A" }).click();
  await page.keyboard.type("#include <iostream>\nint main() {\nstd::cout << 1;\n}\n");
  await expect(page.getByLabel("Language of program A")).toHaveValue("cpp");
  await page.getByRole("textbox", { name: "Program B" }).click();
  await page.keyboard.type("print(1)\n");
  await expect(page.getByRole("button", { name: "Compare" })).toBeEnabled();
});

test("two Python programs are run on the same inputs, and the behaviour ring fills", async ({ page }) => {
  const broken = await watchPolicy(page);
  await page.goto("/#/tools/similarity");
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByRole("button", { name: "Compare" }).click();
  await page.getByRole("img", { name: /behaviour not tested/ }).waitFor({ timeout: 60_000 });
  await page.getByRole("button", { name: "Run both" }).click();
  await expect(page.getByText("The same on 10 of 10 inputs")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("img", { name: /behaviour the same on 10 of 10 inputs/ })).toBeVisible();
  // Opposite answers around the same number are never the same by themselves.
  for (const [side, word] of [["A", "odd"], ["B", "even"]]) {
    await page.getByRole("textbox", { name: `Program ${side}` }).click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText(`n = int(input())\nprint(n, "is ${word}")\n`);
  }
  await page.getByLabel("What the programs read, one line for each value").fill("n: int 1..9");
  await page.getByRole("button", { name: "Run both" }).click();
  await expect(page.getByText("The same on 0 of 10 inputs")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("On 10 inputs, the numbers are the same and only the words differ.")).toBeVisible();
  expect(await broken()).toEqual([]);
});

test("the legend's dots are round", async ({ page }) => {
  await page.goto("/#/tools/similarity");
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByRole("button", { name: "Compare" }).click();
  await page.getByRole("img", { name: /^Similarity/ }).waitFor({ timeout: 60_000 });
  const sizes = await page.locator(".legend .dot").evaluateAll((dots) => dots.map((d) => [d.clientWidth, d.clientHeight]));
  expect(sizes).toEqual([[10, 10], [10, 10], [10, 10]]);
});
