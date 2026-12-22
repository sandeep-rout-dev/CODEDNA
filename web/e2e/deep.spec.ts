import { expect, test } from "@playwright/test";
import type { ClassResult, Submission } from "../src/engine/types";

declare global {
  interface Window {
    runClass(s: Submission[], workers: number): Promise<{ result: ClassResult; loading: number; total: number }>;
  }
}

/** Deep nesting strains a browser's small stack. Every file is compared or refused by name. */
test.setTimeout(240_000);

test("deeply nested files never stop a class", async ({ page, browserName }) => {
  const nest = (open: string, middle: string, close: string, n: number) => open.repeat(n) + middle + close.repeat(n);
  const kinds: Record<string, [string, (n: number) => string]> = {
    lambda: ["py", (n) => `x = ${nest("lambda a: ", "1", "", n)}\n`],
    list: ["py", (n) => `x = ${nest("[", "1", "]", n)}\n`],
    call: ["py", (n) => `x = ${nest("f(", "1", ")", n)}\n`],
    arrow: ["js", (n) => `const f = ${nest("(a) => ", "1", "", n)};\n`],
    array: ["js", (n) => `const x = ${nest("[", "1", "]", n)};\n`],
    blocks: ["c", (n) => `int main(void) { ${nest("if (a) { ", "b = 1;", " }", n)} return 0; }\n`],
    loops: ["java", (n) => `class A { void f() { ${nest("while (a) { ", "b++;", " }", n)} } }\n`],
    ternary: ["cpp", (n) => `int x = ${nest("a ? b : ", "1", "", n)};\n`],
  };
  const people: Submission[] = [{ name: "ordinary", submittedAt: null, files: [{ path: "a.py", text: "print(sum(map(int, input().split())))\n" }] }];
  for (const [kind, [ending, make]] of Object.entries(kinds))
    for (const n of [150, 230, 300, 400, 440, 480])
      people.push({ name: `${kind}-${n}`, submittedAt: null, files: [{ path: `a.${ending}`, text: make(n) }] });
  await page.goto("/parity.html");
  const { result } = await page.evaluate((s) => window.runClass(s, 2), people);
  console.log(browserName, "refused:", JSON.stringify(result.failed));
  expect(result.analysed).toContain("ordinary");
  expect(result.analysed.length + Object.keys(result.failed).length).toBe(people.length);
  expect(new Set(Object.values(result.failed))).toEqual(new Set(["Code is too deeply nested to analyse"]));
});
