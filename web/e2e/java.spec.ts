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
const J = (body: string, before = "") => ({ "Main.java": `import java.util.*;\n${before}\npublic class Main {\n  static int deep(int n) { return n == 0 ? 0 : deep(n - 1) + 1; }\n  public static void main(String[] args) throws Exception {\n    ${body}\n  }\n}\n` });

test("Java is compiled and run in sealed areas, and nothing is sent", async ({ page, baseURL }) => {
  const asked: string[] = [], refused: string[] = [];
  page.context().on("request", (r) => asked.push(`${r.method()} ${r.url()}`));
  page.on("console", (m) => /Content Security Policy/.test(m.text()) && refused.push(m.text()));
  await page.goto("/parity.html");
  expect(await run(page, J(`Scanner in = new Scanner(System.in); int n = in.nextInt(); System.out.println(n * 2 + " é €");`), ["21\n", "4"])).toEqual([
    { status: "ok", output: "42 é €\n", detail: "", path: null, line: null }, { status: "ok", output: "8 é €\n", detail: "", path: null, line: null }]);
  // several files in packages, an old version beside them, and a file whose name was changed by the upload
  expect(await run(page, { "src/app/Main (1).java": `package app;\nimport app.model.Shape;\npublic class Main { public static void main(String[] a) { System.out.println(new Shape(3).area()); } }`, "src/app/model/Shape.java": `package app.model;\npublic class Shape { int r; public Shape(int r) { this.r = r; } public int area() { return r * r; } }`, "old/Broken.java": "public class Broken { int }" })).toMatchObject([{ status: "ok", output: "9\n" }]);
  expect(await run(page, { "Main.java": "public class Main {\n  public static void main(String[] args) {\n    int x = \"s\";\n  }\n}" })).toEqual([{ status: "not_compiled", output: "", detail: "incompatible types: java.lang.String cannot be converted to int", path: "Main.java", line: 3 }]);
  expect(asked.filter((a) => !a.startsWith(`GET ${baseURL}/`) && !a.startsWith(`GET blob:${baseURL}/`) && !a.startsWith("GET data:text/javascript"))).toEqual([]);
  expect(refused.filter((r) => /wasm|eval/.test(r))).toEqual([]);
});

test("crashes, threads, sleeping, leaving and endless programs", async ({ page }) => {
  await page.goto("/parity.html");
  for (const [body, want] of [
    ["int[] a = new int[2]; System.out.println(1); int x = a[5];", { status: "error", output: "1\n", detail: "ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 2" }],
    ["System.out.println(1 / (args.length));", { status: "error", detail: "ArithmeticException: / by zero" }],
    ["String s = args.length == 0 ? null : \"\"; s.length();", { status: "error", detail: "NullPointerException" }],
    ["throw new IllegalStateException(\"mine\");", { status: "error", detail: "IllegalStateException: mine" }],
    ["new Scanner(System.in).nextInt();", { status: "more_input" }],
    ["System.out.println(deep(9000));", { status: "ok", output: "9000\n" }],
    ["System.out.println(deep(-1));", { status: "error", detail: "StackOverflowError: a recursion without an end?" }],
    ["System.out.print(\"a\"); System.exit(1); System.out.print(\"b\");", { status: "ok", output: "a" }],
    ["Thread t = new Thread(() -> { try { Thread.sleep(60000); } catch (Exception e) {} System.out.println(\"late\"); }); t.start(); System.out.println(\"main\");", { status: "ok", output: "main\nlate\n" }],
    ["Object o = new Object(); synchronized (o) { o.wait(); }", { status: "error", detail: "Every thread waits for another one, so the program would never end" }],
    ["for (;;);", { status: "timeout" }], ["for (;;) System.out.println(\"xxxxxxxxxxxxxxxxxxxx\");", { status: "output_limit" }],
    ["try { Object o = \"s\"; Integer i = (Integer) o; } catch (Exception e) { System.out.println(e.getMessage()); }", { status: "unsupported", detail: "Java's own words for an error, which are different here" }],
  ] as const) expect([body, ...(await run(page, J(body), [""], 3))], body).toMatchObject([body, want]);
  expect(await run(page, J("for (;;);"), ["", ""], 1)).toMatchObject([{ status: "timeout" }, { status: "not_tried" }]);
});

test("what this library lacks is not the student's mistake", async ({ page }) => {
  await page.goto("/parity.html");
  for (const [before, body, want] of [
    ["import java.util.concurrent.*;", "ExecutorService e = Executors.newFixedThreadPool(2);", { status: "unsupported", detail: "java.util.concurrent.ExecutorService" }],
    ["import javax.swing.*;", "new JFrame(\"x\").setVisible(true);", { status: "unsupported", detail: "javax.swing" }],
    ["import java.util.concurrent.locks.ReentrantLock;", "new ReentrantLock().lock();", { status: "unsupported", detail: "java.util.concurrent.locks" }],
    ["import org.junit.Test;", "", { status: "unsupported", detail: "org.junit" }],
    ["", "System.out.println(Thread.currentThread().getState());", { status: "unsupported", detail: "java.lang.Thread.getState" }],
    ["", "System.out.println(\"a\".lenght());", { status: "not_compiled", detail: /^cannot find method lenght\(\)/, line: 6 }],
    ["", "Foo f = new Foo();", { status: "not_compiled", detail: /class Foo/ }],
  ] as const) {
    const [got] = (await run(page, J(body, before))) as { status: string; detail: string; line: number }[];
    expect([body, got.status], got.detail).toEqual([body, want.status]);
    if (typeof want.detail === "string") expect(got.detail).toBe(want.detail);
    else expect(got.detail).toMatch(want.detail);
    if ("line" in want) expect(got.line).toBe(want.line);
  }
  expect(await run(page, { "A.java": "class A { int x; }" })).toMatchObject([{ status: "not_compiled", detail: "there is no main method" }]);
});

test("a mixed class with Java: the download is announced and only then asked for", async ({ page }) => {
  const gets: string[] = [];
  page.on("request", (r) => /java-\d|clang-\d/.test(r.url()) && gets.push(r.url()));
  const files: Record<string, string> = Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`py${i}/main.py`, `n = int(input())\nprint(sum(range(n + 1)) + ${i} - ${i})\n`]));
  files["asha/Sum.java"] = `import java.util.Scanner;\npublic class Sum {\n  public static void main(String[] args) {\n    Scanner in = new Scanner(System.in);\n    int n = in.nextInt(), total = 0;\n    for (int i = 0; i <= n; i++) total += i;\n    System.out.println(total);\n  }\n}\n`;
  files["bilal/Main.java"] = `public class Main {\n  public static void main(String[] args) {\n    int n\n  }\n}\n`;
  files["chitra/Gui.java"] = `import javax.swing.JFrame;\npublic class Gui { public static void main(String[] args) { new JFrame("x"); } }\n`;
  await page.goto("/#/tools/batch");
  await page.getByLabel("Choose files").setInputFiles({ name: "Mixed.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([p, t]) => [p, strToU8(t)])))) });
  await page.getByRole("button", { name: "Compare 7 submissions" }).click();
  await page.getByRole("tab", { name: "Tests" }).click({ timeout: 90_000 });
  await expect(page.getByText(/^Java needs a compiler of about 5 MB/)).toBeVisible();
  expect(gets).toEqual([]);
  expect(await problems(page)).toEqual([]);
  await page.getByRole("button", { name: "Add a test" }).click();
  await page.getByLabel("Input of test 1").fill("4");
  await page.getByLabel("Expected answer of test 1").fill("10");
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("7 run · 0 not run")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByRole("row", { name: /^asha/ }).locator(".passed")).toHaveText(/1/);
  await expect(page.getByRole("row", { name: /^bilal/ })).toContainText("Did not compile: line 3: ';' expected");
  await expect(page.getByRole("row", { name: /^chitra/ })).toContainText("Can't be run here: it uses javax.swing");
  expect(gets.filter((g) => /clang/.test(g))).toEqual([]);
});

test("60 programs in Java with 5 tests", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "measured in one browser");
  await page.goto("/parity.html");
  const started = Date.now();
  const results = await page.evaluate(() => window.testClass(Array.from({ length: 60 }, (_, i) => ({ name: `s${i}`, submittedAt: null, files: [{ path: "Main.java", text: `import java.util.*;\n// ${i}\npublic class Main {\n  public static void main(String[] args) {\n    Scanner in = new Scanner(System.in);\n    int n = in.nextInt();\n    List<Integer> v = new ArrayList<>();\n    for (int i = 0; i < n; i++) v.add(in.nextInt());\n    Collections.sort(v);\n    for (int x : v) System.out.print(x + " ");\n    System.out.printf("%.2f%n", v.stream().mapToInt(x -> x).average().orElse(0));\n  }\n}\n` }] })),
    { kind: "program", tests: ["3\n3 1 2\n", "1\n5\n", "0\n", "2\n9 8\n", "4\n1 1 2 0\n"].map((input) => ({ input, expected: null })), tolerance: null, numbersOnly: false, seconds: 5, main: {} }));
  const seconds = (Date.now() - started) / 1000;
  console.log(`60 programs in Java: ${seconds.toFixed(0)} seconds`);
  expect(results.students.flatMap((s) => s.cases).every((c) => c.status === "ok")).toBe(true);
  expect(results.students[59].cases[0].output).toBe("1 2 3 2.00\n");
  expect(seconds).toBeLessThan(120);
});
