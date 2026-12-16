import { expect, test } from "@playwright/test";

test("the sample class opens in under 2 seconds on a 10 Mbit/s connection, without the engine", async ({ page, browserName }) => {
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  if (browserName === "chromium") {
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.emulateNetworkConditions",
      { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 10e6 / 8 });
  }
  const started = Date.now();
  await page.goto("/#/class/sample");
  await expect(page.getByRole("tabpanel")).toBeVisible();
  const seconds = (Date.now() - started) / 1000;
  console.log(`${browserName}: sample open after ${seconds} s`);
  expect(seconds).toBeLessThan(2);
  await page.getByRole("link", { name: "asha and bilal" }).click();
  await expect(page.getByText(/Written in Java and Python/)).toBeVisible();
  expect(asked.filter((p) => p.startsWith("/vendor/"))).toEqual([]);
});
