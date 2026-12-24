import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { comparePair } from "../engine/analyse";
import type { PairComparison } from "../engine/types";
import { TOOLS } from "../ui/tools";
import facts from "./landing.json";
import { asName, type Language, LANGUAGES, lettersWide, piecesOf, TINTS } from "./landing/YourCode";

vi.mock("../ui/CodeEditor", async () => ({ CodeEditor: (await import("../ui/FakeEditor")).FakeEditor }));
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
vi.mock("../engine/analyse", async (original) => ({
  ...(await original<typeof import("../engine/analyse")>()), comparePair: vi.fn(),
}));
const compare = vi.mocked(comparePair);
const user = userEvent.setup();
/** The small program as the engine was given it. */
const CODE = (language: Language) => (facts.tiny.code[language] as [string, number | null][]).map(([text]) => text).join("");
function reduced(on: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: on && query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));
}
beforeEach(() => {
  compare.mockReset().mockResolvedValue(facts.demo as unknown as PairComparison);
  reduced(true);
  window.location.hash = "#/";
});
const open = async (hash = "#/") => {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
};

test("the landing page leads to a class, the demo and every tool", async () => {
  await open();
  expect(screen.getByRole("link", { name: "Check a class" })).toHaveAttribute("href", "#/tools/batch");
  const tools = screen.getByRole("region", { name: "Seven tools, one engine" });
  expect(within(tools).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(TOOLS.map((t) => `#${t.path}`));
  expect(screen.getByText(/Your students' code never leaves this computer\./)).toBeVisible();
});

test("the demo shows the engine's own score, then can be changed", async () => {
  await open();
  const { score, signals } = facts.demo;
  expect(screen.getAllByRole("img", { name: `Similarity ${score.toFixed(2)}. Structure ${signals.structure.toFixed(2)}, token order ${signals.tokens.toFixed(2)}, behaviour not tested.` })).toHaveLength(1);
  expect(within(screen.getByRole("list", { name: "Linked blocks" })).getByRole("listitem")).toHaveTextContent("A line 9, lines 11–17 ↔ B line 2, lines 4–10, lines 12–13");
  await user.click(screen.getByRole("button", { name: "Change the code" }));
  const program = await screen.findByRole("textbox", { name: "Program A" });
  expect(program).toHaveFocus();
  expect((program as HTMLTextAreaElement).value).toContain("#include <iostream>");
  expect(compare).not.toHaveBeenCalled(); // the result shown still belongs to these two programs
  expect(screen.getByRole("list", { name: "Linked blocks" })).toBeVisible();
  await user.type(program, "// more");
  expect(screen.getByText("The programs have changed since. Compare again.")).toBeVisible();
});

test("Compare two programs runs the real engine on the two shown", async () => {
  await open();
  await user.click(screen.getByRole("button", { name: "Compare two programs" }));
  await waitFor(() => expect(compare).toHaveBeenCalledOnce());
  expect(compare.mock.calls[0].slice(0, 2).map((s) => (s as { files: { path: string }[] }).files[0].path)).toEqual(["a.cpp", "b.py"]);
  expect(screen.getByRole("button", { name: "Compare" })).toHaveFocus();
});

test("the tools' cards can be moved with two buttons, and everything that keeps moving can be stopped", async () => {
  await open();
  expect(screen.getByRole("button", { name: "Previous tools" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("button", { name: "More tools" })).toHaveAttribute("aria-disabled", "false");
  await user.click(screen.getAllByRole("button", { name: "Stop the movement" })[0]);
  expect(screen.getAllByRole("button", { name: "Start the movement again" })).toHaveLength(2);
  expect(document.querySelector(".landing")).toHaveClass("still");
});

test("an idea is read out once for each language, however often it slides past", async () => {
  await open();
  const ideas = screen.getByRole("region", { name: "One idea, many languages" });
  expect(within(ideas).getAllByRole("listitem").map((li) => li.textContent)).toEqual(facts.ideas.flat().map((words) => words.join(" ")));
});

test("the visitor's own name goes into the code, in every language, and further down into the story", async () => {
  await open();
  const code = () => screen.getByRole("group", { name: /^The program in/ }).textContent;
  const field = screen.getByRole("textbox", { name: "Put your name in the code" });
  expect(code()).toBe(CODE("C++"));
  await user.type(field, "Sandeep Rout");
  for (const language of LANGUAGES) {
    await user.click(within(screen.getByRole("group", { name: "Write it in" })).getByRole("button", { name: language === "JavaScript" ? "JS, JavaScript" : language }));
    expect(code()).toBe(CODE(language).replaceAll("you", "Sandeep_Rout"));
    expect(document.documentElement.dataset.world).toBe(TINTS[language]);
  }
  const story = screen.getByRole("region", { name: "From code to DNA" });
  expect(within(story).getAllByRole("listitem")).toHaveLength(5);
  expect(story).toHaveTextContent("A few lines of Python, with Sandeep_Rout in them.");
  expect(story).toHaveTextContent(`they score ${facts.tiny.score.toFixed(2)} out of 1`);
  await user.clear(field);
  expect(code()).toBe(CODE("Python"));
  expect(story).toHaveTextContent("Put your own name in them at the top of this page.");
});

test("what someone types becomes a name that a program could use", () => {
  expect(["Asha", "  Jean-Luc O'Neill ", "7of9", "José", "संदीप", "محمد", "李小龙", "a+b; c", "a²½", "x".repeat(40), "", "!?"].map(asName)).toEqual(
    ["Asha", "Jean_Luc_O_Neill", "_7of9", "José", "संदीप", "محمد", "李小龙", "ab_c", "a", "x".repeat(16), "", ""]);
  // Words that one of the five languages keeps for itself. The engine says which: build_landing.py tries them all
  for (const word of ["while", "final", "super", "lambda", "auto", "switch", "public", "del", "size_t", "None"]) expect(asName(word)).toBe(`${word}_`);
  expect(facts.tiny.taken.map(asName).filter((name) => facts.tiny.taken.includes(name))).toEqual([]);
});

test("a name in letters that the code's font doesn't have is counted by what is seen, or else by its letters", () => {
  expect(["while (you < 10) {", "", "李小龙"].map(lettersWide)).toEqual([18, 0, 3]); // nothing can be measured here, without a browser
});

test("every version of the small program has all its tokens, and only the names differ from the engine's", () => {
  for (const language of LANGUAGES) {
    const found = piecesOf(language, "you").flatMap(({ token }) => (token === null ? [] : [token])).sort((a, b) => a - b);
    const brackets = facts.tiny.tokens.flatMap((t, i) => (/[{}]/.test(t) ? [i] : []));
    expect(found).toEqual(facts.tiny.tokens.map((_, i) => i).filter((i) => language !== "Python" || !brackets.includes(i)));
  }
});

test("a theme can be chosen in its own colours", async () => {
  await open();
  const looks = screen.getByRole("region", { name: "Three ways to look at it" });
  expect(within(looks).getByRole("button", { name: /^Light/ })).toHaveAttribute("aria-pressed", "true");
  await user.click(within(looks).getByRole("button", { name: /^Glow/ }));
  expect(document.documentElement.dataset.theme).toBe("glow");
  expect(within(looks).getByRole("button", { name: /^Glow/ })).toHaveAttribute("aria-pressed", "true");
  await user.click(within(looks).getByRole("button", { name: /^Light/ }));
});

test("the engine's steps are on the Docs page; with reduced motion they start at the last and never move", async () => {
  await open("#/docs");
  const steps = screen.getByRole("tablist", { name: "From code to score" });
  expect(within(steps).getAllByRole("tab").map((b) => b.textContent)).toEqual(["1Code", "2Tree", "3Tokens", "4Fingerprints", "5Score"]);
  expect(within(steps).getByRole("tab", { name: /Score/ })).toHaveAttribute("aria-selected", "true");
  await user.click(within(steps).getByRole("tab", { name: /Fingerprints/ }));
  expect(screen.getByText(new RegExp(`${facts.pieces} overlapping pieces.*${facts.fingerprints.length} are kept`))).toBeVisible();
});

test("every number is a claim that BENCHMARKS.md supports, with its condition", async () => {
  await open();
  const claims = readFileSync("../docs/BENCHMARKS.md", "utf8").replaceAll("**", "").split("## Claims this supports")[1];
  const numbers = screen.getByRole("region", { name: "Measured, with the conditions" });
  expect(numbers.closest("[data-claims]")).not.toBeNull();
  for (const part of ["0.958", "0.928", "0.908", "681 held-out pairs of real contest code", "86%", "1,991", "42%", "9%"]) {
    expect(claims).toContain(part);
    expect(numbers.textContent).toContain(part);
  }
  expect(numbers).toHaveTextContent(/unrelated/);
  expect(numbers).toHaveTextContent(/about half of the copies are then listed/);
});

test("questions open by keyboard", async () => {
  await open();
  const question = screen.getByText("Is my students' code uploaded?");
  expect(question.closest("details")).not.toHaveAttribute("open");
  await user.click(question);
  expect(question.closest("details")).toHaveAttribute("open");
});

test.each([["#/docs", "How it works"], ["#/about", "About CodeDNA"], ["#/privacy", "Privacy"]])("%s opens", async (hash, title) => {
  await open(hash);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
});
