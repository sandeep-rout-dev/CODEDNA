import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { Benchmarks } from "./Benchmarks";

const markdown = readFileSync("../docs/BENCHMARKS.md", "utf8").replaceAll("**", "");
const results = markdown.slice(markdown.indexOf("## Accuracy"));
/** The cells of the first Markdown row that starts with `label`. */
const row = (label: string) => {
  const line = results.split("\n").find((l) => l.startsWith(`| ${label} |`));
  expect(line, label).toBeDefined();
  return line!.split("|").slice(2, -1).map((c) => c.trim());
};

test("the accuracy table equals the measured results", () => {
  render(<Benchmarks />);
  const table = screen.getByRole("table", { name: /How often a copy outscores/ });
  for (const label of ["ConPlag template-free", "IR-Plag", "Cross-language Java/C++, same task", "XLCoST, 5 languages, different programs"]) {
    const [codedna, jplag, , dolos] = row(label);
    const cells = within(table.querySelector(`tr[data-row="${label}"]`)!).getAllByRole("cell").map((c) => c.textContent);
    expect(cells).toEqual([codedna, jplag, dolos]);
  }
});

test("the class table equals the measured results", () => {
  render(<Benchmarks />);
  const table = screen.getByRole("table", { name: /One copy hidden/ });
  for (const label of ["IR-Plag, CodeDNA now, score only", "IR-Plag, CodeDNA now, standout", "Java/C++, CodeDNA now, standout"]) {
    const cells = within(table.querySelector(`tr[data-row="${label}"]`)!).getAllByRole("cell").map((c) => c.textContent);
    expect(cells).toEqual(row(label));
  }
});

test("the newer languages are described as measured", () => {
  render(<Benchmarks />);
  expect(row("Either")).toEqual(["5,584", "0.992", "2,510 of 2,792 (90%)", "4 of 2,792"]);
  expect(screen.getByText(/5,584 pairs that nothing had used/)).toHaveTextContent("90% of the translations were found, and 4 of 2,792 unrelated pairs were flagged");
  expect(screen.getByText(/TypeScript, Go and Kotlin are new: accuracy not measured yet/)).toBeVisible();
});

test("the limits are stated, inside an element marked as claims", () => {
  render(<Benchmarks />);
  expect(screen.getByText(/about half of the copies/i)).toBeVisible();
  expect(screen.getByText(/AI-rewritten code was not tested/)).toBeVisible();
  expect(screen.getByRole("heading", { level: 1 }).closest("[data-claims]")).not.toBeNull();
});
