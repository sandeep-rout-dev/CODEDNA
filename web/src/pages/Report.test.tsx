import "fake-indexeddb/auto";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { pairKey } from "../engine/types";
import { deleteClass, listClasses, putClass, putReview, putTests } from "../store/db";
import { exampleClass, exampleTests, review, submissions } from "../store/example";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();
const paper = () => screen.getByRole("article");

beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
});

async function open(subs = submissions) {
  await putClass({ ...exampleClass(), submissions: subs });
  await putReview("c1", pairKey("asha", "bilal"), review("followup", "ask about line 30"));
  window.location.hash = "#/class/c1/pair/0/report";
  render(<App />);
  await screen.findByRole("heading", { name: "Why these two?" });
}

test("the report has the reasons, both programs, the engine version, the date and the limits", async () => {
  await open();
  const text = paper().textContent!;
  expect(text).toContain("1 matching region covers 71% of asha");
  expect(text).toContain("print(x)");
  expect(text).toContain("print(p)");
  expect(text).toContain("CodeDNA engine 0.2.0");
  expect(text).toContain(String(new Date().getFullYear()));
  expect(text).toContain("A score describes similarity in structure. It does not show how the similarity came about, or who wrote the code first. Short solutions to the same task often look alike.");
});

test("the date is that of the latest comparison, not of the class", async () => {
  await putClass({ ...exampleClass(), comparedAt: "2026-07-09T08:00:00.000Z" });
  window.location.hash = "#/class/c1/pair/0/report";
  render(<App />);
  expect(await screen.findByText(/Compared by structure on 9 July 2026/)).toBeVisible();
});

test("hiding a name replaces it everywhere outside the code and file names", async () => {
  await open();
  await user.click(screen.getByRole("checkbox", { name: "Hide asha's name" }));
  expect(paper().textContent).not.toContain("asha");
  expect(paper().textContent).toContain("Student A");
  expect(paper().textContent).toContain("bilal");
  expect(paper().innerHTML.replaceAll("stroke-dasharray", "")).not.toContain("asha"); // labels for screen readers too
  expect(screen.getByText("Names inside the code or file names are not hidden.")).toBeVisible();
});

test("notes are left out unless asked for", async () => {
  await open();
  expect(paper().textContent).not.toContain("line 30");
  expect(paper().textContent).not.toContain("Follow up");
  await user.click(screen.getByRole("checkbox", { name: "Include my notes" }));
  expect(paper().textContent).toContain("ask about line 30");
});

test("submission times are shown only if both are known", async () => {
  await open();
  expect(paper().textContent).not.toMatch(/Submitted/);
  cleanup();
  await open(submissions.map((s) => ({ ...s, submittedAt: "2026-03-01T09:00:00.000Z" })));
  expect(paper().textContent).toMatch(/Submitted.*2026/);
});

test("Print opens the browser's print window", async () => {
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  await open();
  await user.click(screen.getByRole("button", { name: /Print/ }));
  expect(print).toHaveBeenCalled();
});

test("the report gives a shared wrong answer with the date of the run, and no other student's name", async () => {
  const tests = exampleTests();
  tests.results!.shared.push({ a: "bilal", b: "chitra", tests: [0], text: "Both gave chitra's answer" });
  await putClass(exampleClass());
  await putTests("c1", tests);
  await open();
  const text = paper().textContent!;
  expect(text).toMatch(/From your tests, run on 2 March 2026.*Both gave the same wrong answer on 1 of 2 tests/s);
  expect(text).not.toContain("chitra");
});

test("what the tests found can be left out of a report", async () => {
  await putClass(exampleClass());
  await putTests("c1", exampleTests());
  await open();
  await user.click(screen.getByRole("checkbox", { name: "Include what your tests found" }));
  expect(paper().textContent).not.toMatch(/From your tests/);
});
