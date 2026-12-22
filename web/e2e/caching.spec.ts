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
