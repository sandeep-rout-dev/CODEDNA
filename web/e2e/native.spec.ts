import { expect, type Page, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import type { Submission } from "../src/engine/types";
import type { TestSettings } from "../src/tester/types";
import { problems } from "./contrast";

test.setTimeout(300_000);
test.use({ actionTimeout: 15_000 });

const run = (page: Page, files: Record<string, string>, tests = [""], seconds = 5) => page.evaluate(async ([all, inputs, limit]) => {
  const results = await window.testClass([{ name: "s", files: Object.entries(all).map(([path, text]) => ({ path, text })), submittedAt: null }] as Submission[],
    { kind: "program", tests: inputs.map((input) => ({ input, expected: null })), tolerance: null, numbersOnly: false, seconds: limit, main: {} } as TestSettings);
  return results.students[0]?.cases.map(({ passed: _, message: __, ...c }) => c) ?? Object.values(results.notRun);
}, [files, tests, seconds] as const);

test("C and C++ are compiled and run in sealed areas, and nothing is sent", async ({ page, baseURL }) => {
  const asked: string[] = [], refused: string[] = [];
  page.context().on("request", (r) => asked.push(`${r.method()} ${r.url()}`));
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && refused.push(m.text()));
  await page.goto("/parity.html");
  expect(await run(page, { "main.c": `#include <stdio.h>\nint main(){int n;scanf("%d",&n);printf("%d\\n",n*2);}` }, ["21\n", "4"])).toEqual([
    { status: "ok", output: "42\n", detail: "", path: null, line: null }, { status: "ok", output: "8\n", detail: "", path: null, line: null }]);
  expect(await run(page, { "main.cpp": `#include <iostream>\n#include "list.h"\nint main(){List l;int x;while(std::cin>>x)l.add(x);std::cout<<l.sum()<<std::endl;}`, "list.h": `#include <vector>\nstruct List{std::vector<int> v;void add(int x);int sum();};`, "list.cpp": `#include "list.h"\nvoid List::add(int x){v.push_back(x);}int List::sum(){int t=0;for(int x:v)t+=x;return t;}` }, ["1 2 3"])).toMatchObject([{ status: "ok", output: "6\n" }]);
  expect(await run(page, { "main.c": "int main(){\n  int x = ;\n}" })).toEqual([{ status: "not_compiled", output: "", detail: "expected expression", path: "main.c", line: 2 }]);
  expect(asked.filter((a) => !a.startsWith(`GET ${baseURL}/`) && !a.startsWith(`GET blob:${baseURL}/`) && !a.startsWith("GET data:text/javascript"))).toEqual([]);
  expect(refused.filter((r) => /wasm|eval/.test(r))).toEqual([]);
});

test("crashes read the same in every browser; endless and greedy programs are stopped, and the next one runs", async ({ page }) => {
  await page.goto("/parity.html");
  const C = (body: string) => ({ "main.c": `#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint deep(int n){int a[9];a[0]=n;return deep(n+1)+a[0];}\nint main(){${body}}` });
  for (const [body, status, detail] of [["int*p=0;*(p+500000000)=1;", "error", /segmentation fault/], ["int z=0;printf(\"%d\",1/z);", "error", /^Divided a whole number by zero$/], ["return deep(0);", "error", /recursion without an end/],
    ["int(*f)(int)=(int(*)(int))7;return f(1);", "error", /wrong pointer/], ["for(;;);", "timeout", /^$/], ["for(;;)puts(\"xxxxxxxxxxxxxxxxxxxxxxxxx\");", "output_limit", /^$/], ["for(;;){char*p=malloc(50000000);if(!p)abort();memset(p,1,50000000);}", "memory", /^$/]] as const) {
    const [first] = (await run(page, C(body), ["", ""], 3)) as { status: string; detail: string }[];
    expect([body, first.status], first.detail).toEqual([body, status]);
    expect(first.detail).toMatch(detail);
  }
  expect(await run(page, C("puts(\"fine\");"))).toMatchObject([{ output: "fine\n" }]);
});

test("a broken download of the compiler repairs itself", async ({ page }) => {
  let cut = 0, lost = 0;
  await page.route(/clang-[125]\.gz/, async (route) => {
    if (/clang-2/.test(route.request().url()) && lost++ < 1) return route.abort();
    if (cut++ > 1) return route.continue();
    const response = await route.fetch();
    return route.fulfill({ response, body: (await response.body()).subarray(0, 100_000) });
  });
  await page.goto("/parity.html");
  expect(await run(page, { "main.c": `#include <stdio.h>\nint main(){puts("whole");}` })).toMatchObject([{ output: "whole\n" }]);
  expect(cut + lost).toBeGreaterThan(3);
});

test("a mixed class: the download is announced, seen and kept, and what can't be run isn't blamed", async ({ page }) => {
  const gets: string[] = [];
  page.on("request", (r) => /clang-0/.test(r.url()) && gets.push(r.url()));
  const right = (i: number) => `n = int(input())\nprint(sum(range(n + 1)) + ${i} - ${i})\n`;
  const files: Record<string, string> = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`py${i}/main.py`, right(i)]));
  files["asha/sum.cpp"] = `#include <iostream>\nusing namespace std;\nint main() {\n  int n, total = 0;\n  cin >> n;\n  for (int i = 0; i < n; i++) total += i;\n  cout << total << endl;\n}\n`;
  files["bilal/sum.c"] = `#include <stdio.h>\nint main() {\n  int n, t = 0, i = 0;\n  scanf("%d", &n);\n  while (i < n) { t = t + i; i = i + 1; }\n  printf("%d", t);\n  return 0;\n}\n`;
  files["chitra/main.c"] = `#include <stdio.h>\nint main() {\n  int n\n  scanf("%d", &n);\n}\n`;
  files["dev/main.cpp"] = `#include <windows.h>\nint main() { Beep(1, 1); }\n`;
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Mixed.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([p, t]) => [p, strToU8(t)])))) });
  await page.getByRole("button", { name: "Compare 10 submissions" }).click();
  await page.getByRole("tab", { name: "Tests" }).click({ timeout: 90_000 });
  await expect(page.getByText(/need a compiler of about 25 MB/)).toBeVisible();
  expect(gets).toEqual([]); // not before it is wanted
  expect(await problems(page)).toEqual([]);
  await page.getByRole("button", { name: "Add a test" }).click();
  await page.getByLabel("Input of test 1").fill("4");
  await page.getByLabel("Expected answer of test 1").fill("10");
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("10 run · 0 not run")).toBeVisible({ timeout: 180_000 });
  await expect(page.getByRole("row", { name: /^asha/ })).toContainText("C++");
  await expect(page.getByRole("row", { name: /^chitra/ })).toContainText("Did not compile: line 3: expected ';' at end of declaration");
  await expect(page.getByRole("row", { name: /^dev/ })).toContainText("Can't be run here: it uses windows.h");
  await expect(page.getByRole("row", { name: /^dev/ }).locator(".passed")).toHaveText("–"); // not "0 of 1"
  await expect(page.locator(".shared")).toContainText(/asha and bilal|bilal and asha/);
  await page.getByRole("tab", { name: "Marks" }).click();
  await page.getByRole("button", { name: "From your tests" }).click();
  await page.getByRole("button", { name: "Whole class" }).click();
  await expect(page.getByRole("row", { name: /^dev/ })).toContainText("no value");
  await page.getByRole("tab", { name: "Tests" }).click();
  await page.getByText("a function", { exact: true }).click();
  await expect(page.getByText(/only whole programs can be tested, not a function/).first()).toBeVisible();
});

test("stopping while the compiler works ends the run", async ({ page }) => {
  const slow = "#include <bits/stdc++.h>\nint main(){std::cout<<1;}\n";
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Slow.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`s${i}/main.cpp`, strToU8(slow + "// ".concat(String(i)))])))) });
  await page.getByRole("button", { name: "Compare 8 submissions" }).click();
  await page.getByRole("tab", { name: "Tests" }).click({ timeout: 90_000 });
  await page.getByRole("button", { name: "Add a test" }).click();
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText(/[1-3] of 8 programs tested/)).toBeVisible({ timeout: 90_000 });
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByRole("button", { name: "Run tests" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/This run was stopped/)).toBeVisible();
});

test("60 programs in C++ with 5 tests take less than three minutes", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "measured in one browser");
  await page.goto("/parity.html");
  const started = Date.now();
  const results = await page.evaluate(() => window.testClass(Array.from({ length: 60 }, (_, i) => ({ name: `s${i}`, submittedAt: null, files: [{ path: "main.cpp", text: `#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n// ${i}\nint main() {\n  int n;\n  cin >> n;\n  vector<int> v(n);\n  for (int &x : v) cin >> x;\n  sort(v.begin(), v.end());\n  for (int x : v) cout << x << " ";\n  cout << endl;\n}\n` }] })),
    { kind: "program", tests: ["3\n3 1 2\n", "1\n5\n", "0\n", "2\n9 8\n", "4\n1 1 2 0\n"].map((input) => ({ input, expected: null })), tolerance: null, numbersOnly: false, seconds: 5, main: {} }));
  const seconds = (Date.now() - started) / 1000;
  console.log(`60 programs in C++: ${seconds.toFixed(0)} seconds`);
  expect(results.students.flatMap((s) => s.cases).every((c) => c.status === "ok")).toBe(true);
  expect(seconds).toBeLessThan(180);
});
