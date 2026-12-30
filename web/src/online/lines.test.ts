import { expect, test } from "vitest";
import type { Submission } from "../engine/types";
import { addressOf, linesOf, privacyCheck, searchFor, withoutComment } from "./lines";

const one = (name: string, text: string, path = "main.py"): Submission => ({ name, files: [{ path, text }], submittedAt: null });
const ODD = "while abs(guess * guess - number) > tolerance:";

test.each([
  ["total = price * 2  # by Asha", "a.py", "total = price * 2"], ['url = "http://x#y" # z', "a.py", 'url = "http://x#y"'], ["half = total // 2", "a.py", "half = total // 2"],
  ["int a = 1; // Asha", "A.java", "int a = 1;"], ['s = "a // b \\" // c"; /* Asha */', "a.c", 's = "a // b \\" // c";'], [" * by Asha", "A.java", ""], ["*total = price * 2;", "a.c", "*total = price * 2;"],
  ['"""Written by Asha"""', "a.py", ""], ["# Asha", "a.py", ""], ["#include <stdio.h>", "a.c", "#include <stdio.h>"], ["$a = 1; # Asha", "a.php", "$a = 1;"],
])("%s in %s is looked for as %s", (line, path, wanted) => {
  expect(withoutComment(line, path)).toBe(wanted);
});

test("unusual lines come first; starter code, common lines, imports and repeats don't come at all", () => {
  const common = "average_mark = total_marks / count_students";
  const text = `import collections.something\n${common}\n${ODD}\n${ODD}\nx = 1\nstarter_value = read_everything(path)\nprint(total)`;
  const everyone = [one("asha", text), ...["b", "c", "d", "e"].map((n) => one(n, common))];
  const { suggested, all } = linesOf(everyone[0], everyone, [{ path: "s.py", text: "starter_value   = read_everything(path)  # given" }]);
  expect(suggested.map((l) => l.text)).toEqual([ODD]);
  expect(all.map((l) => [l.text, l.at])).toEqual([["import collections.something", 1], [common, 2], [ODD, 3]]);
});

test("a line that two students share can still be suggested", () => {
  const everyone = [one("asha", ODD), one("bilal", ODD), one("chitra", "print(1)")];
  expect(linesOf(everyone[0], everyone, []).suggested).toHaveLength(1);
});

test("lines that may name somebody are pointed out", () => {
  const check = privacyCheck("Asha Das", ["Asha Das", "Bilal Khan", "ଆଶା ଦାସ"]);
  for (const line of ['print("Marks for ASHA")', "ashaTotal = 1", "das_total = 1"]) expect(check(line), line).toMatch(/the student's name/);
  expect(check("bilalsResult = 2")).toMatch(/another student/);
  expect(check('print("ଆଶା")')).toMatch(/another student/);
  expect(check('mail = "x.y@school.edu"')).toMatch(/email/);
  expect(check("roll = 22051234")).toMatch(/roll number/);
  expect(check("dashboard = washable + 12345")).toBeNull();
  expect(privacyCheck("program 1", ["program 1"])("program = parse(text)")).toBeNull();
});

test("the search is exact, and quotes and backslashes survive", () => {
  const lines = ['print("a\\n" + b)', "x = a & b + 100%"];
  expect(searchFor(lines)).toBe('"print(\\"a\\\\n\\" + b)" "x = a & b + 100%"');
  const url = new URL(addressOf(searchFor(lines)));
  expect(url.origin + url.pathname).toBe("https://github.com/search");
  expect(url.searchParams.get("q")).toBe(searchFor(lines));
  expect(url.searchParams.get("type")).toBe("code");
});

test("three of the longest lines fit into one search, and a huge program is quick", () => {
  const long = Array.from({ length: 20_000 }, (_, i) => `value_${i} = compute_something(${i}, "${"q".repeat(i % 400)}")`).join("\n");
  const started = performance.now();
  const { all } = linesOf(one("asha", long), [one("asha", long)], []);
  expect(performance.now() - started).toBeLessThan(3000);
  expect(searchFor([...all].sort((a, b) => b.text.length - a.text.length).slice(0, 3).map((l) => l.text)).length).toBeLessThanOrEqual(1000);
});
