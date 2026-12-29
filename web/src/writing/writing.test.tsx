import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { editor } from "../ui/testing";
import { measure, syllables } from "./readable";
import type { Asked, Issue } from "./types";
import { ownWords } from "./words";
import { WritingCheck } from "./WritingCheck";

const user = userEvent.setup();
const issue = (text: string, problem: string, more: Partial<Issue> = {}): Issue =>
  ({ from: text.indexOf(problem), to: text.indexOf(problem) + problem.length, problem, kind: "Spelling", message: "Did you mean this?", instead: [], name: false, ...more });

/** Finds "recieved" and "the the", and takes Odisha for a name unless it was added. */
class FakeChecker {
  static asked: Asked[] = [];
  static answer = true;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror = null;
  terminate() {}
  postMessage(asked: Asked) {
    FakeChecker.asked.push(asked);
    if (!FakeChecker.answer) return;
    const { text, words } = asked;
    const issues = [
      ...(text.includes("recieved") ? [issue(text, "recieved", { instead: ["received", "relieved"] })] : []),
      ...(text.includes("the the") ? [issue(text, "the ", { kind: "Repetition", instead: [""] })] : []),
      ...(text.includes("Odisha") && !words.includes("Odisha") ? [issue(text, "Odisha", { name: true })] : []),
    ];
    queueMicrotask(() => act(() => this.onmessage?.({ data: { id: asked.id, issues, english: !text.includes("Fluss") } })));
  }
}
beforeEach(() => {
  localStorage.clear();
  FakeChecker.asked = [];
  FakeChecker.answer = true;
  vi.stubGlobal("Worker", FakeChecker);
});
afterEach(() => vi.unstubAllGlobals());
const write = async (text: string) => {
  render(<WritingCheck />);
  await user.upload(screen.getByLabelText("Upload a file"), new File([text], "a.txt"));
  await vi.waitFor(() => expect(editor("Your text")).toHaveTextContent(text));
};

test("a change is made only when it is pressed, in the right place", async () => {
  await write("I recieved it in the the end.");
  const list = await screen.findByRole("list", { name: "Found in your text" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  await user.click(within(list).getByRole("button", { name: "Change recieved to received" }));
  expect(editor("Your text")).toHaveTextContent("I received it in the the end.");
  await user.click(await screen.findByRole("button", { name: /^Take it out/ }));
  await vi.waitFor(() => expect(editor("Your text")).toHaveTextContent("I received it in the end."));
  expect(await screen.findByText(/Nothing found\. That doesn't mean there is no mistake/)).toBeVisible();
});

test("names are listed apart, and stay known in this browser", async () => {
  await write("We went to Odisha by train.");
  const names = await screen.findByRole("region", { name: "Names?" });
  expect(names).toHaveTextContent("Odisha");
  expect(screen.queryByRole("list", { name: "Found in your text" })).toBeNull();
  await user.click(within(names).getByRole("button", { name: "Add it to my words" }));
  expect(ownWords()).toEqual(["Odisha"]);
  await vi.waitFor(() => expect(screen.queryByRole("region", { name: "Names?" })).toBeNull());
  await user.click(screen.getByText("Your words (1)"));
  await user.click(screen.getByRole("button", { name: "Remove Odisha" }));
  expect(ownWords()).toEqual([]);
});

test("what is ignored stays away, another English is asked for, and another language is pointed out", async () => {
  await write("I recieved it.");
  await user.click(await screen.findByRole("button", { name: "Ignore recieved" }));
  expect(screen.queryByRole("list", { name: "Found in your text" })).toBeNull();
  await user.selectOptions(screen.getByLabelText(/^English/), "American");
  await vi.waitFor(() => expect(FakeChecker.asked.at(-1)!.english).toBe("american"));
  await user.upload(screen.getByLabelText("Upload a file"), new File(["Der Fluss ist lang."], "b.txt"));
  expect(await screen.findByText(/This doesn't look like English/)).toBeVisible();
});

test("the text is not kept anywhere", async () => {
  await write("My secret words");
  expect(JSON.stringify({ ...localStorage })).not.toContain("secret");
});

test("while the checker comes, the page says so", () => {
  FakeChecker.answer = false;
  render(<WritingCheck />);
  expect(screen.getByRole("progressbar", { name: "Getting the checker" })).toBeInTheDocument();
});

test("words, sentences and time are counted, and how easy it is to read", () => {
  const easy = "The cat sat on the mat. It was a good cat. ".repeat(6);
  expect(measure(easy)).toMatchObject({ words: 66, sentences: 12, minutes: 1, level: "Very easy", long: 0 });
  expect(measure("Institutional considerations necessitate comprehensive organisational transformation. ".repeat(9)).level).toBe("Very hard");
  expect(measure("It cost 3.5 lakh, i.e. a lot. \"Really?\" She laughed.\nA heading").sentences).toBe(4);
  expect(measure("")).toMatchObject({ words: 0, sentences: 0, level: null });
  expect([syllables("make"), syllables("water"), syllables("banana"), syllables("the")]).toEqual([1, 2, 3, 1]);
});
