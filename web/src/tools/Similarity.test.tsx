import "fake-indexeddb/auto";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { comparePair, EngineError } from "../engine/analyse";
import type { PairComparison } from "../engine/types";
import { detail } from "../store/example";

vi.mock("../ui/CodeEditor", async () => ({ CodeEditor: (await import("../ui/FakeEditor")).FakeEditor }));
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
vi.mock("../engine/analyse", async (original) => ({
  ...(await original<typeof import("../engine/analyse")>()), comparePair: vi.fn(),
}));
const compare = vi.mocked(comparePair);
const user = userEvent.setup();

const found = (more: Partial<PairComparison> = {}): PairComparison => ({
  score: 0.81, signals: { structure: 0.86, tokens: 0.79, added: 0 }, problems: {}, warnings: {},
  detail: { ...detail(), regions: [{ a: [[1, 2]], b: [[2, 3]], size: 12 }, { a: [[4, 4]], b: [[5, 5]], size: 6 }] },
  ...more,
});

beforeEach(() => {
  compare.mockReset().mockResolvedValue(found());
});

async function open(path: string) {
  window.location.hash = `#${path}`;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}
const program = (side: "A" | "B") => screen.getByRole("textbox", { name: `Program ${side}` });
async function type(side: "A" | "B", text: string) {
  await user.click(program(side));
  await user.paste(text);
}
const compareButton = () => screen.getByRole("button", { name: "Compare" });

test("two pasted programs are compared, and the result shows the rings, the legend and the reasons", async () => {
  await open("/tools/similarity");
  expect(compareButton()).toBeDisabled();
  await type("A", "def f(xs):\n    return sum(xs)\n");
  await type("B", "def g(ys):\n    return sum(ys)\n");
  expect(screen.getByLabelText("Language of program A")).toHaveValue("python");
  await user.click(compareButton());
  const result = screen.getByRole("region", { name: "Result" });
  expect(await within(result).findByRole("img", { name: /^Similarity 0\.81\. Structure 0\.86, token order 0\.79/ })).toBeVisible();
  expect(within(result).getByText("0.79")).toBeVisible();
  expect(within(result).getByText(/1 matching region covers 71% of A and 64% of B/)).toBeVisible();
  expect(compare.mock.calls[0][0]).toMatchObject({ name: "A", files: [{ path: "a.py", text: "def f(xs):\n    return sum(xs)\n" }] });
});

test("picking a match marks it in both programs", async () => {
  await open("/tools/similarity");
  await user.click(screen.getByRole("button", { name: "Use an example" }));
  await user.click(compareButton());
  await screen.findByRole("img", { name: /^Similarity/ });
  await user.click(screen.getByRole("button", { name: "Match 2, line 4" }));
  expect(screen.getByRole("button", { name: "Match 2, line 4" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "Match 2, line 5" })).toHaveAttribute("aria-pressed", "true");
});

test("Cross-Language Check needs two languages, and says where to go otherwise", async () => {
  await open("/tools/cross-language");
  await type("A", "def f(xs):\n    return sum(xs)\n");
  await type("B", "def g(ys):\n    return sum(ys)\n");
  expect(compareButton()).toBeDisabled();
  expect(compareButton()).toHaveAccessibleDescription(/Both programs are in Python/);
  expect(within(screen.getByRole("region", { name: "Input" })).getByRole("link", { name: "Similarity Check" }))
    .toHaveAttribute("href", "#/tools/similarity");
  await user.selectOptions(screen.getByLabelText("Language of program B"), "Java");
  expect(compareButton()).toBeEnabled();
});

test("Cross-Language Check lists the linked blocks", async () => {
  await open("/tools/cross-language");
  await user.click(screen.getByRole("button", { name: "Use an example" }));
  expect(screen.getByLabelText("Language of program A")).not.toHaveValue(
    (screen.getByLabelText("Language of program B") as HTMLSelectElement).value);
  await user.click(compareButton());
  const linked = await screen.findByRole("list", { name: "Linked blocks" });
  expect(within(linked).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "1A lines 1–2 ↔ B lines 2–3", "2A line 4 ↔ B line 5",
  ]);
});

test("a side that can't be compared says why", async () => {
  compare.mockResolvedValue(found({ score: null, signals: null, detail: null, problems: { b: "This program is empty" } }));
  await open("/tools/similarity");
  await type("A", "x = 1\n");
  await type("B", "# only a comment\n");
  await user.click(compareButton());
  expect(await screen.findByRole("alert")).toHaveTextContent("Program B: This program is empty");
});

test("a program that doesn't read as its language is pointed out under it", async () => {
  compare.mockResolvedValue(found({ warnings: { a: "Parts of this program don't read as Java." } }));
  await open("/tools/similarity");
  await type("A", "x = 1\n");
  await type("B", "y = 2\n");
  await user.click(compareButton());
  expect(await screen.findByText("Parts of this program don't read as Java.")).toBeVisible();
});

test("identical programs score 1.00", async () => {
  compare.mockResolvedValue(found({ score: 1, signals: { structure: 1, tokens: 1, added: 0 } }));
  await open("/tools/similarity");
  await type("A", "x = 1\n");
  await type("B", "x = 1\n");
  await user.click(compareButton());
  expect(await screen.findByRole("img", { name: /^Similarity 1\.00\. Structure 1\.00, token order 1\.00/ })).toBeVisible();
});

test("an engine that fails says so, and the programs stay", async () => {
  compare.mockRejectedValue(new EngineError("The comparison engine could not be loaded or stopped unexpectedly. Try again."));
  await open("/tools/similarity");
  await type("A", "x = 1\n");
  await type("B", "y = 2\n");
  await user.click(compareButton());
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be loaded");
  expect(program("A")).toHaveTextContent("x = 1");
});

test("changing a program after comparing marks the result as old", async () => {
  await open("/tools/similarity");
  await user.click(screen.getByRole("button", { name: "Use an example" }));
  await user.click(compareButton());
  await screen.findByRole("img", { name: /^Similarity/ });
  await type("A", "\n# more");
  await waitFor(() => expect(screen.getByText("The programs have changed since. Compare again.")).toBeVisible());
});

test("two files can be uploaded at once, and their languages come from their names", async () => {
  await open("/tools/cross-language");
  await user.upload(screen.getByLabelText("Upload files"), [
    new File(["int main() { return 0; }\n"], "one.cpp"), new File(["print(1)\n"], "two.py"),
  ]);
  expect(screen.getByLabelText("Language of program A")).toHaveValue("cpp");
  expect(screen.getByLabelText("Language of program B")).toHaveValue("python");
  expect(program("B")).toHaveTextContent("print(1)");
});
