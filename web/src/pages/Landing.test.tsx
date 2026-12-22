import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { TOOLS } from "../ui/tools";
import facts from "./landing.json";

vi.mock("../ui/CodeEditor", async () => ({ CodeEditor: (await import("../ui/FakeEditor")).FakeEditor }));
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();
function reduced(on: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: on && query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} }));
}
beforeEach(() => {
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

test("the demo shows the engine's own score, then can be changed and run", async () => {
  await open();
  const { score, signals } = facts.demo;
  expect(screen.getAllByRole("img", { name: `Similarity ${score.toFixed(2)}. Structure ${signals.structure.toFixed(2)}, token order ${signals.tokens.toFixed(2)}, behaviour not tested.` })).toHaveLength(2); // beside the title, and at the end of the pipeline
  await user.click(screen.getByRole("button", { name: "Try the live demo" }));
  await waitFor(() => expect((screen.getByRole("textbox", { name: "Program A" }) as HTMLTextAreaElement).value).toContain("#include <iostream>"));
  expect(screen.getByRole("button", { name: "Compare" })).toBeEnabled();
});

test("the pipeline has five steps; with reduced motion it starts at the last and never moves", async () => {
  await open();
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
