import { defineConfig, devices } from "@playwright/test";

// Another port lets two parts of the tests run side by side: E2E_PORT=4819 npx playwright test tools
const port = process.env.E2E_PORT ?? "4817";
const site = `http://127.0.0.1:${port}`;

export default defineConfig({
  outputDir: `test-results/${port}`,
  testDir: "e2e",
  timeout: 90_000, // the heavy files ask for more
  expect: { timeout: 15_000 },
  workers: Number(process.env.E2E_WORKERS ?? 1), // most tests start several engine workers of their own
  reporter: [["list"]],
  use: { baseURL: site, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
  webServer: {
    command: `node scripts/serve.mjs dist-e2e ${port}`,
    url: `${site}/parity.html`,
    reuseExistingServer: false,
  },
});
