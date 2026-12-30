import { expect, test } from "@playwright/test";

test("the engine is kept by the browser, under an address that changes with its content", async ({ page }) => {
  const answers: { path: string; cache: string }[] = [];
  page.on("response", (r) => answers.push({ path: new URL(r.url()).pathname, cache: r.headers()["cache-control"] ?? "" }));
  await page.goto("/#/new");
  const files = () => answers.filter((a) => a.path.startsWith("/vendor/"));
  await expect.poll(() => new Set(files().map((a) => a.path)).size, { timeout: 60_000 }).toBeGreaterThan(8);
  await page.waitForLoadState("networkidle");
  const engine = files();
  for (const { path, cache } of engine) {
    expect(path).toMatch(/^\/vendor\/[0-9a-f]{12}\//);
    expect(cache).toBe("public, max-age=31536000, immutable");
  }
  expect((await page.request.get("/")).headers()["cache-control"] ?? "").not.toContain("immutable");
  expect((await page.request.get("/vendor/third-party.txt")).status()).toBe(200);
});

test("a file that isn't there is never kept, so a gap while publishing heals by itself", async ({ page }) => {
  let there = false;
  for (const path of ["/assets/index-old.css", "/vendor/000000000000/engine.zip"]) {
    const answer = await page.request.get(path);
    expect([answer.status(), answer.headers()["cache-control"]], path).toEqual([404, "no-store"]);
  }
  const missing = (await (await page.request.get("/assets/index-old.css")).headers());
  await page.route("**/assets/*.css", (route) => (there ? route.continue() : route.fulfill({ status: 404, headers: missing, body: "Not found" })));
  await page.goto("/");
  const colour = () => page.evaluate(() => getComputedStyle(document.body).marginTop);
  expect(await colour()).toBe("8px"); // no stylesheet: the browser's own margin
  there = true;
  await page.reload();
  await expect.poll(colour).toBe("0px");
});
