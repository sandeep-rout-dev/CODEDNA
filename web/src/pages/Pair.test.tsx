import "fake-indexeddb/auto";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { explainPair } from "../engine/analyse";
import { pairKey, type PairDetail } from "../engine/types";
import { changeReview, deleteClass, getReviews, listClasses, putClass, putTests } from "../store/db";
import { detail, exampleClass, exampleTests, result, settings, submissions } from "../store/example";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
vi.mock("../engine/analyse", async (original) => ({
  ...(await original<typeof import("../engine/analyse")>()), explainPair: vi.fn(),
}));
const explain = vi.mocked(explainPair);
const AB = pairKey("asha", "bilal");
const user = userEvent.setup();
let scrolled: Element[];

beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
  explain.mockReset().mockImplementation(async (r, p) => r.details[pairKey(p.a, p.b)] ?? detail());
  scrolled = [];
  Element.prototype.scrollTo = function (this: Element) { scrolled.push(this); } as never;
});

async function open(change: Partial<PairDetail> = {}, hash = "#/class/c1/pair/0", subs = submissions) {
  await putClass({ ...exampleClass(), submissions: subs,
                   result: { ...result, details: { [AB]: { ...detail(), ...change } } } });
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 2, name: "Why these two?" });
}
const side = (name: string) => screen.getByRole("region", { name: new RegExp(`^${name}`) });
const lines = (name: string, kind = "") => [...side(name).querySelectorAll(`.line${kind}`)];

test("both programs and the reasons are shown with names filled in", async () => {
  await open();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("asha and bilal");
  expect(screen.getByText(/1 matching region covers 71% of asha and 64% of bilal/)).toBeVisible();
  expect(lines("asha")).toHaveLength(3);
  expect(lines("bilal")[0]).toHaveTextContent("# b");
  expect(document.body.textContent).not.toContain("⟦");
});

test("picking a region or a reason scrolls both sides to it", async () => {
  await open();
  await user.click(within(side("asha")).getByRole("button", { name: "Match 1" }));
  expect(scrolled).toHaveLength(2);
  expect(lines("asha", ".active").map((l) => l.getAttribute("data-line"))).toEqual(["1", "2"]);
  expect(lines("bilal", ".active").map((l) => l.getAttribute("data-line"))).toEqual(["2", "3"]);
  await user.click(screen.getByRole("button", { name: /Show in the code/ }));
  expect(scrolled).toHaveLength(4);
});

test("a reason without lines has nothing to pick", async () => {
  await open();
  expect(screen.getAllByRole("button", { name: /Show in the code/ })).toHaveLength(1);
});

test("regions carry a number as well as a colour; overlapping regions show both", async () => {
  await open({ regions: [{ a: [[1, 2]], b: [[2, 3]], size: 9 }, { a: [[2, 3]], b: [[4, 4]], size: 5 }] });
  const numbers = lines("asha").map((l) => l.querySelector(".regions")!.textContent);
  expect(numbers).toEqual(["1", "12", "2"]);
  expect(lines("asha")[0].className).not.toBe(lines("asha")[2].className);
});

test("lines between the matching parts of a region stay plain", async () => {
  await open({ regions: [{ a: [[1, 1], [3, 3]], b: [[2, 3]], size: 9 }] });
  expect(lines("asha").map((l) => l.querySelector(".regions")!.textContent)).toEqual(["1", "", "1"]);
  expect(within(side("asha")).getAllByRole("button", { name: "Match 1" })).toHaveLength(1);
  await user.click(within(side("bilal")).getByRole("button", { name: "Match 1" }));
  expect(lines("asha", ".active").map((l) => l.getAttribute("data-line"))).toEqual(["1", "3"]);
});

test("a project shows each file's own name and line numbers", async () => {
  const project = [{ ...submissions[0], files: [{ path: "util.py", text: "u = 1\nv = 2" }, { path: "main.py", text: "x = 1\ny = 2\nz = 3" }] },
                   ...submissions.slice(1)];
  await open({ filesA: [{ path: "main.py", first: 1, last: 3 }, { path: "util.py", first: 4, last: 5 }] }, undefined, project);
  expect(within(side("asha")).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["main.py", "util.py"]);
  expect(lines("asha").map((l) => l.querySelector(".at")!.textContent)).toEqual(["1", "2", "3", "1", "2"]);
  expect(lines("asha")[3]).toHaveTextContent("u = 1");
});

test("code is shown as text, never as a page", async () => {
  const evil = "<img src=x onerror=alert(1)>";
  await open({}, undefined, [{ ...submissions[0], files: [{ path: "a.py", text: `${evil}\n2\r\n3` }] }, ...submissions.slice(1)]);
  expect(lines("asha")[0]).toHaveTextContent(evil);
  expect(side("asha").querySelector("img")).toBeNull();
});

test("a mark saves at once; a note saves after typing stops", async () => {
  await open();
  await user.click(screen.getByRole("radio", { name: "Follow up" }));
  await waitFor(async () => expect((await getReviews("c1"))[AB]?.status).toBe("followup"));
  fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "ask about line 30" } });
  expect((await getReviews("c1"))[AB].note).toBe("");
  await waitFor(async () => expect((await getReviews("c1"))[AB].note).toBe("ask about line 30"), { timeout: 2000 });
  expect((await getReviews("c1"))[AB].status).toBe("followup");
});

test("leaving right after typing still saves the note, to the pair it belongs to", async () => {
  await open();
  fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "quick" } });
  await user.click(screen.getByRole("link", { name: /All results/ }));
  await waitFor(async () => expect(await getReviews("c1")).toEqual({ [AB]: expect.objectContaining({ note: "quick" }) }));
});

test("a pair without a stored detail shows progress, then the detail", async () => {
  let finish!: (d: PairDetail) => void;
  explain.mockImplementation(() => new Promise((r) => (finish = r)));
  await putClass(exampleClass());
  window.location.hash = "#/class/c1/pair/1";
  render(<App />);
  expect(await screen.findByText(/Working out what matches/)).toBeVisible();
  await waitFor(() => expect(explain).toHaveBeenCalled());
  await act(async () => finish(detail()));
  expect(screen.getByRole("heading", { name: "Why these two?" })).toBeVisible();
});

test("if the detail can't be worked out, the code is still shown and can be tried again", async () => {
  explain.mockRejectedValueOnce(new Error("gone"));
  await putClass(exampleClass());
  window.location.hash = "#/class/c1/pair/1";
  render(<App />);
  expect(await screen.findByRole("alert")).toHaveTextContent("could not be worked out");
  expect(lines("asha")).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Why these two?" })).toBeVisible();
});

test("next and previous follow the review list", async () => {
  const pairs = result.pairs.map((p, i) => ({ ...p, review: i !== 1 }));
  await putClass({ ...exampleClass(), result: { ...result, pairs } });
  window.location.hash = "#/class/c1/pair/0";
  render(<App />);
  expect(await screen.findByText("Pair 1 of 2 to review")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Previous" })).toBeNull();
  expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "#/class/c1/pair/2");
});

test("a pair that doesn't exist says so", async () => {
  await putClass(exampleClass());
  window.location.hash = "#/class/c1/pair/99";
  render(<App />);
  expect(await screen.findByText(/no such pair/i)).toBeVisible();
});

test("a note saved in another tab appears here, and a mark set here keeps it", async () => {
  await open();
  await act(() => changeReview("c1", AB, { note: "from the other tab", was: [""] }));
  await waitFor(() => expect(screen.getByLabelText("Notes")).toHaveValue("from the other tab"));
  await user.click(screen.getByRole("radio", { name: "Looked at" }));
  await waitFor(async () => expect((await getReviews("c1"))[AB]).toMatchObject({ status: "looked", note: "from the other tab" }));
});

test("typing here is not disturbed by another tab, and both notes are kept", async () => {
  await open();
  fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "mine" } });
  await act(() => changeReview("c1", AB, { note: "theirs", was: [""] }));
  expect(screen.getByLabelText("Notes")).toHaveValue("mine");
  await waitFor(() => expect(screen.getByLabelText("Notes")).toHaveValue("mine\n\nAlso written in another tab:\ntheirs"), { timeout: 2000 });
});

const SHARED = /Both gave the same wrong answer on 1 of 2 tests/;
const reasonItems = () => within(screen.getByRole("region", { name: "Why these two?" })).getAllByRole("listitem");

test.each([["asha", "bilal"], ["bilal", "asha"]])("a rare shared wrong answer comes first, from your tests (%s, %s)", async (a, b) => {
  const tests = exampleTests();
  tests.results!.shared[0] = { ...tests.results!.shared[0], a, b };
  await putClass(exampleClass());
  await putTests("c1", tests);
  await open();
  const first = reasonItems()[0];
  expect(first).toHaveTextContent("From your tests");
  expect(first).toHaveTextContent(SHARED);
  expect(first).not.toHaveTextContent("The tests have changed since this run");
});

test("a shared wrong answer says when the tests have changed since", async () => {
  await putClass(exampleClass());
  await putTests("c1", { ...exampleTests(), settings: { ...settings, seconds: 9 } });
  await open();
  expect(reasonItems()[0]).toHaveTextContent("The tests have changed since this run");
});

test("a pair without a shared wrong answer shows nothing about tests", async () => {
  const tests = exampleTests();
  tests.results!.shared = [{ ...tests.results!.shared[0], b: "chitra" }];
  await putClass(exampleClass());
  await putTests("c1", tests);
  await open();
  expect(screen.queryByText(/From your tests/)).toBeNull();
  expect(screen.queryByText(SHARED)).toBeNull();
});
