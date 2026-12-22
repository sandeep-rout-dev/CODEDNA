import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Submission } from "../src/engine/types";
import type { RawCase, TestResults, TestSettings } from "../src/tester/types";

declare global {
  interface Window {
    testClass(submissions: Submission[], settings: TestSettings): Promise<TestResults>;
  }
}

type Program = { name: string; kind: "program" | "function"; tests: string[]; files: Submission["files"]; cases: RawCase[] };
const PROGRAMS: Program[] = JSON.parse(readFileSync("tests/tester/programs.json", "utf8"));

const settings = (kind: TestSettings["kind"], tests: string[]): TestSettings => ({
  kind, tests: tests.map((input) => ({ input, expected: null })), tolerance: 0.01, numbersOnly: false, seconds: 5, main: {},
});

test.setTimeout(240_000);

test("programs do the same in the sealed area as in normal Python", async ({ page }) => {
  await page.goto("/parity.html");
  for (const { name, kind, tests, files, cases } of PROGRAMS) {
    const results = await page.evaluate(([s, t]) => window.testClass(s, t), [
      [{ name, files, submittedAt: null }], settings(kind, tests)] as [Submission[], TestSettings]);
    const plain = results.students[0].cases.map(({ passed: _, message: __, ...raw }) => raw);
    expect(plain, name).toEqual(cases);
  }
});

test("60 short programs with 5 tests take less than two minutes", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "measured in one browser");
  await page.goto("/parity.html");
  const [short] = PROGRAMS;
  const people = Array.from({ length: 60 }, (_, i) => ({ name: `s${i}`, files: short.files, submittedAt: null }));
  const started = Date.now();
  const results = await page.evaluate(([s, t]) => window.testClass(s, t), [
    people, settings("program", [...short.tests, "2\n4 6\n", "3\n1 1 1\n"])] as [Submission[], TestSettings]);
  const seconds = (Date.now() - started) / 1000;
  console.log(`60 programs: ${seconds.toFixed(0)} seconds`);
  expect(results.students.flatMap((s) => s.cases).every((c) => c.status === "ok")).toBe(true);
  expect(seconds).toBeLessThan(120);
});
