import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { ClassResult } from "../src/engine/types";

declare global {
  interface Window {
    runParity(): Promise<ClassResult>;
  }
}

const expected = JSON.parse(readFileSync("tests/parity/expected.json", "utf8"));

/** Every number within 1e-9, everything else identical; returns the first few differences. */
function differences(a: unknown, b: unknown, at = "", found: string[] = []): string[] {
  if (found.length >= 5) return found;
  if (typeof a === "number" && typeof b === "number") {
    if (Math.abs(a - b) >= 1e-9) found.push(`${at}: ${a} != ${b}`);
  } else if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) differences((a as never)[k], (b as never)[k], `${at}/${k}`, found);
  } else if (a !== b) found.push(`${at}: ${a} != ${b}`);
  return found;
}

test.setTimeout(240_000);

test("browser scores match the normal engine", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await page.goto("/parity.html");
  const actual = await page.evaluate(() => window.runParity());
  expect(actual.pairs).toHaveLength(2016);
  expect(differences(actual, expected)).toEqual([]);
  expect(problems).toEqual([]); // nothing was blocked by the security policy
});
