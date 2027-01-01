import "fake-indexeddb/auto";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { comparePair } from "../engine/analyse";
import { deleteClass, listClasses, putClass } from "../store/db";
import { detail, exampleClass, result } from "../store/example";

vi.mock("../ui/CodeEditor", async () => ({ CodeEditor: (await import("../ui/FakeEditor")).FakeEditor }));
vi.mock("../ui/GraphCanvas", () => ({ GraphCanvas: () => <div>graph</div> }));
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
vi.mock("../engine/analyse", async (original) => ({
  ...(await original<typeof import("../engine/analyse")>()), comparePair: vi.fn(),
}));
const user = userEvent.setup();
beforeEach(async () => {
  Element.prototype.scrollTo = (() => {}) as never;
  for (const c of await listClasses()) await deleteClass(c.id);
});
async function open(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

test("a class's pair is explained, and another pair can be chosen", async () => {
  await putClass(exampleClass());
  await open("#/tools/explain");
  expect(await screen.findByRole("heading", { name: "Why these two?" })).toBeVisible();
  expect(screen.getByLabelText("Class")).toHaveValue("c1");
  const pairs = screen.getByLabelText("Pair");
  expect(within(pairs).getAllByRole("option").map((o) => o.textContent)).toEqual([
    "asha and bilal, 0.81", "asha and chitra, 0.35", "bilal and chitra, 0.20"]);
  await user.selectOptions(pairs, "bilal and chitra, 0.20");
  expect(window.location.hash).toBe("#/tools/explain"); // moving through the menu opens nothing by itself
  await user.click(screen.getByRole("button", { name: "Open this pair" }));
  expect(window.location.hash).toBe("#/class/c1/pair/2");
});

test("the pair page shows the parts of the score when they were kept, and the score alone when not", async () => {
  const parts = { ...exampleClass("c2"), result: { ...result, details: { '["asha","bilal"]': { ...detail(), signals: { structure: 0.9, tokens: 0.6, added: 0 } } } } };
  await putClass(exampleClass());
  await putClass(parts);
  await open("#/class/c1/pair/0");
  expect(await screen.findByRole("img", { name: "Similarity 0.81." })).toBeVisible();
  window.location.hash = "#/class/c2/pair/0";
  expect(await screen.findByRole("img", { name: /^Similarity 0\.81\. Structure 0\.90, token order 0\.60/ })).toBeVisible();
  const tabs = screen.getByRole("navigation", { name: "Tools" });
  expect(within(tabs).getByRole("link", { name: "Explain Match" })).toHaveAttribute("aria-current", "page");
});

test("two files are explained, and a reason shows its lines in both", async () => {
  vi.mocked(comparePair).mockResolvedValue({ score: 0.81, signals: { structure: 0.9, tokens: 0.6, added: 0 }, detail: detail(), problems: {}, warnings: {} });
  await open("#/tools/explain");
  await user.click(screen.getByRole("button", { name: "Two files" }));
  await user.click(screen.getByRole("button", { name: "Use an example" }));
  await user.click(screen.getByRole("button", { name: "Explain" }));
  await user.click(await screen.findByRole("button", { name: "Show in the code: reason 1" }));
  expect(screen.getByRole("textbox", { name: "Program A" })).toHaveAttribute("data-focus", "[[1,2]]");
  expect(screen.getByRole("textbox", { name: "Program B" })).toHaveAttribute("data-focus", "[[2,3]]");
});

test("the class tools open the class in the address, and say when it isn't there", async () => {
  await putClass(exampleClass());
  await open("#/tools/graph/c1");
  expect(await screen.findByText("graph")).toBeVisible();
  expect(screen.getByLabelText("Class")).toHaveValue("c1");
  window.location.hash = "#/tools/tester/nope";
  expect(await screen.findByText(/isn't saved in this browser/)).toBeVisible();
});

test("choosing a class by keyboard keeps the focus on the menu", async () => {
  await putClass(exampleClass());
  await putClass({ ...exampleClass("c2"), title: "Another" });
  await open("#/tools/graph/c1");
  const menu = await screen.findByLabelText("Class");
  await screen.findByRole("option", { name: "Another" });
  menu.focus();
  await user.selectOptions(menu, "Another");
  expect(window.location.hash).toBe("#/tools/graph/c2");
  await screen.findByText("graph");
  expect(screen.getByLabelText("Class")).toHaveFocus();
});

test("a class that was never compared says what to do", async () => {
  await putClass({ ...exampleClass(), result: null });
  await open("#/tools/graph/c1");
  expect(await screen.findByText(/hasn't been compared yet/)).toBeVisible();
});

test("the Code Tester compares two programs too", async () => {
  await open("#/tools/tester");
  await user.click(screen.getByRole("button", { name: "Compare two programs" }));
  expect(screen.getByRole("button", { name: "Run both" })).toHaveAccessibleDescription("Paste or upload both programs first.");
  await user.click(screen.getByRole("button", { name: "Use an example" }));
  expect(screen.getByRole("button", { name: "Run both" })).toBeEnabled();
  await user.selectOptions(screen.getByLabelText("Language of program A"), "Go");
  expect(screen.getByRole("button", { name: "Run both" })).toBeDisabled();
  expect(screen.getByText("Only Python, JavaScript, TypeScript, Java, C and C++ programs can run in the browser. Program A is in Go.")).toBeVisible();
});
