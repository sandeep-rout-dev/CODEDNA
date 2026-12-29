import "fake-indexeddb/auto";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { deleteClass, listClasses, putClass } from "../store/db";
import { essayClass, exampleClass } from "../store/example";
import { fromFile, toFile } from "../store/saveFile";
import { TextView } from "./TextView";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();
Element.prototype.scrollTo ??= () => {}; // jsdom can't scroll
beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
});
const open = (hash: string) => {
  window.location.hash = hash;
  render(<App />);
};

test("marks are cut at paragraphs and files, and the words stay what they were", () => {
  const files = [{ path: "a.txt", text: "one two\nthree four" }, { path: "b.txt", text: "five six" }];
  const { container } = render(<TextView name="asha" files={files} onPick={() => {}} spans={[{ path: "a.txt", first: 1, last: 2 }, { path: "b.txt", first: 3, last: 3 }]}
    passages={[{ number: 1, quoted: false, parts: [[4, 13], [19, 23]] }, { number: 2, quoted: true, parts: [[14, 18]] }]} />);
  expect([...container.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["two", "three", "four", "five"]);
  expect([...container.querySelectorAll("p")].map((p) => p.textContent!.replace(/\d/g, ""))).toEqual(["one two", "three four", "five six"]);
  expect(screen.getAllByRole("button")).toHaveLength(2); // one number for each passage
  expect(container.querySelector("mark.quoted")).toHaveTextContent("four");
});

test("a pair of essays shows its shares, its passages in both texts, and a report", async () => {
  await putClass(essayClass());
  open("#/class/e1/pair/0");
  expect(await screen.findByRole("img", { name: "Similarity 0.60. 40% of asha is also in bilal, and 60% of bilal is also in asha." })).toBeVisible();
  expect(screen.getByText("1 passage matches, and 1 more is in quotation marks.")).toBeVisible();
  const text = screen.getByRole("region", { name: "asha's text" });
  expect([...text.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["The river runs", "to"]);
  await user.click(within(text).getByRole("button", { name: "Match 1" }));
  expect(text.querySelector("p.active")).toHaveAttribute("data-line", "2");
  await user.click(screen.getByRole("button", { name: "Show in the text: reason 1" }));
  await user.click(screen.getByRole("link", { name: "Report" }));
  const paper = await screen.findByRole("article");
  expect(paper).toHaveTextContent("Compared by their words");
  expect(paper).toHaveTextContent("Both may quote or follow the same source.");
  expect(paper).not.toHaveTextContent("structure");
});

test("a class of essays has no tests, and the Code Tester doesn't offer it", async () => {
  await putClass(essayClass());
  open("#/class/e1");
  await screen.findByRole("tab", { name: /To review/ });
  expect(screen.queryByRole("tab", { name: "Tests" })).toBeNull();
  window.location.hash = "#/tools/tester";
  await waitFor(() => expect(screen.getByRole("combobox", { name: /Class/ })).toBeVisible());
  expect(screen.queryByRole("option", { name: "Rivers" })).toBeNull();
});

test("a class of essays survives a file, and a class of programs stays one", () => {
  const opened = fromFile(toFile(essayClass(), {}, null)).class;
  expect(opened.kind).toBe("text");
  expect(opened.result).toEqual(essayClass().result);
  expect(fromFile(toFile(exampleClass(), {}, null)).class).not.toHaveProperty("kind");
});
