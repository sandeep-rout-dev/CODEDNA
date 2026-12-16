import { strToU8, zipSync } from "fflate";
import { expect, test } from "@playwright/test";

/** Twelve students: two share a structure under different names, the rest write their own. */
const shared = (total: string, count: string) => `values = [int(x) for x in input().split()]
${total} = 0
${count} = 0
for v in values:
    if v >= 40:
        ${count} += 1
    ${total} += v
best = values[0]
for v in values:
    if v > best:
        best = v
print(${total} / len(values), best, ${count})
`;
const own = (n: number) => [
  "print(sum(map(int, input().split())))\n",
  "import sys\nfor line in sys.stdin:\n    print(line.strip()[::-1])\n",
  "def f(n):\n    return 1 if n < 2 else n * f(n - 1)\nprint(f(int(input())))\n",
  "n = int(input())\nwhile n != 1:\n    print(n)\n    n = n // 2 if n % 2 == 0 else 3 * n + 1\n",
  "words = {}\nfor w in input().split():\n    words[w] = words.get(w, 0) + 1\nprint(sorted(words.items()))\n",
][n % 5] + `# attempt ${n}\n`.repeat(n);

export const classZip = () => Buffer.from(zipSync(Object.fromEntries([
  ["lab4/asha/main.py", shared("total", "passed")],
  ["lab4/bilal/marks.py", shared("acc", "good")],
  ...Array.from({ length: 10 }, (_, i) => [`lab4/student${i + 1}/main.py`, own(i)]),
].map(([path, text]) => [path, strToU8(text)]))));

test("a zip becomes results that are still there after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Check a class" }).first().click();
  await page.getByLabel("Choose files").setInputFiles({ name: "Lab 4.zip", mimeType: "application/zip", buffer: classZip() });
  await expect(page.getByText("Found 12 submissions")).toBeVisible();
  await page.getByRole("button", { name: "Compare 12 submissions" }).click();
  await expect(page.getByText(/12 analysed · 0 skipped/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("row").nth(1)).toContainText("asha and bilal");
  const before = await page.getByRole("tabpanel").innerText();
  await page.reload();
  await expect(page.getByRole("tabpanel")).toBeVisible();
  expect(await page.getByRole("tabpanel").innerText()).toBe(before);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Lab 4" })).toBeVisible();
});
