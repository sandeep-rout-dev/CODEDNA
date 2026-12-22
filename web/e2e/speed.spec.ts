/**
 * The promise in docs/WEBSITE.md: 200 submissions within two minutes using 4 workers.
 * Needs PROGpedia: set CODEDNA_BENCH_DATA to the benchmark data folder.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { ClassResult, Submission } from "../src/engine/types";

declare global {
  interface Window {
    runClass(s: Submission[], workers: number): Promise<{ result: ClassResult; loading: number; total: number }>;
  }
}

const data = process.env.CODEDNA_BENCH_DATA;

test.setTimeout(240_000);

test("a class of 200 real Java programs finishes in time", async ({ page, browserName }) => {
  test.skip(!data, "CODEDNA_BENCH_DATA is not set");
  const folder = join(data!, "progpedia", "00000034", "ACCEPTED");
  const people: Submission[] = [];
  for (const name of readdirSync(folder).sort()) {
    const files = readdirSync(join(folder, name)).filter((f) => f.endsWith(".java"));
    if (files.length === 1 && people.length < 200)
      people.push({ name, submittedAt: null,
                    files: [{ path: files[0], text: readFileSync(join(folder, name, files[0]), "utf8") }] });
  }
  expect(people).toHaveLength(200);
  await page.goto("/parity.html");
  const { result, loading, total } = await page.evaluate((s) => window.runClass(s, 4), people);
  console.log(`${browserName}: loading ${(loading / 1000).toFixed(1)} s, comparing ${((total - loading) / 1000).toFixed(1)} s, ` +
              `${result.pairs.length} pairs, ${result.pairs.filter((p) => p.review).length} to review`);
  expect(result.pairs).toHaveLength(19_900);
  expect((total - loading) / 1000).toBeLessThan(120);
});
