import "fake-indexeddb/auto";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { deleteClass, getTests, listClasses, putClass, putTests } from "../store/db";
import { exampleClass, exampleTests, settings } from "../store/example";
import { stopRun } from "../tester/currentRun";
import * as tester from "../tester/runTests";
import type { TestResults, TestSettings } from "../tester/types";

vi.mock("../ui/GraphCanvas", () => ({ GraphCanvas: () => null })); // jsdom has no canvas
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), workerCount: () => 1, Pool: { start: vi.fn() } }));
vi.mock("../tester/runTests", async (original) => ({
  ...(await original<typeof tester>()), runTests: vi.fn(), checkTests: vi.fn(async () => []), makeInputs: vi.fn(),
}));
const user = userEvent.setup();
afterEach(async () => {
  await act(() => stopRun()); // a run belongs to the site, so one test's run must not reach the next
});

beforeEach(async () => {
  window.location.hash = "#/";
  for (const c of await listClasses()) await deleteClass(c.id);
  vi.mocked(tester.runTests).mockReset();
  vi.mocked(tester.checkTests).mockReset().mockResolvedValue([]);
});

async function open(tests = exampleTests() as Parameters<typeof putTests>[1] | null, saved = exampleClass()) {
  await putClass(saved);
  if (tests) await putTests("c1", tests);
  window.location.hash = "#/class/c1";
  const page = render(<App />);
  await user.click(await screen.findByRole("tab", { name: "Tests" }));
  return page;
}
const runButton = () => screen.getByRole("button", { name: "Run tests" });
const savedSettings = async () => (await getTests("c1"))?.settings;

test("tests are written, changed and removed, and saved as they are typed", async () => {
  await open(null);
  expect(runButton()).toBeDisabled();
  expect(runButton()).toHaveAccessibleDescription("Add a test first.");
  await user.click(screen.getByRole("button", { name: "Add a test" }));
  await user.type(screen.getByLabelText("Input of test 1"), "5{Enter}10");
  await user.type(screen.getByLabelText("Expected answer of test 1"), "15");
  await user.click(screen.getByRole("button", { name: "Add a test" }));
  await user.type(screen.getByLabelText("Input of test 2"), "x");
  expect(runButton()).toBeEnabled();
  await waitFor(async () => expect((await savedSettings())?.tests).toEqual([
    { input: "5\n10", expected: "15" }, { input: "x", expected: null }]));
  await user.click(screen.getByRole("button", { name: "Remove test 1" }));
  await waitFor(async () => expect((await savedSettings())?.tests).toEqual([{ input: "x", expected: null }]));
  await user.clear(screen.getByLabelText("Seconds for each test"));
  await user.type(screen.getByLabelText("Seconds for each test"), "99");
  await user.click(screen.getByLabelText("Compare numbers only"));
  await user.click(screen.getByLabelText("Allow small decimal differences"));
  await waitFor(async () => expect(await savedSettings()).toMatchObject({ seconds: 30, numbersOnly: true, tolerance: null }));
});

test("a problem in a test is shown beside it and stops the run", async () => {
  vi.mocked(tester.checkTests).mockImplementation(async (s: TestSettings) =>
    s.tests[1]?.input === "average" ? [{ test: 1, message: "Write a call with plain values" }] : []);
  await open({ settings: { ...settings, kind: "function", tests: [{ input: "average([1])", expected: "1" }, { input: "average", expected: null }] }, results: null });
  expect(await screen.findByText("Write a call with plain values")).toBeVisible();
  expect(screen.getByLabelText("Call of test 2")).toBeInvalid();
  expect(runButton()).toBeDisabled();
  expect(runButton()).toHaveAccessibleDescription("Correct the tests marked above first.");
  expect(screen.queryByRole("button", { name: "Make inputs for me" })).toBeNull(); // programs only
  await user.type(screen.getByLabelText("Call of test 2"), "(5)");
  await waitFor(() => expect(runButton()).toBeEnabled());
});

test("inputs are made from a description, or the problem with it is shown", async () => {
  await open({ settings, results: null });
  await user.click(screen.getByRole("button", { name: "Make inputs for me" }));
  const description = screen.getByLabelText(/Describe the input/);
  expect(description).toHaveValue("n: int 1..10\nmarks: int[n] 0..100");
  vi.mocked(tester.makeInputs).mockResolvedValueOnce({ problem: "Line 1: 5..1 is empty" });
  await user.click(screen.getByRole("button", { name: "Add these tests" }));
  expect(await screen.findByText("Line 1: 5..1 is empty")).toBeVisible();
  vi.mocked(tester.makeInputs).mockResolvedValueOnce({ inputs: ["1\n0\n", "2\n5 6\n"] });
  await user.click(screen.getByRole("button", { name: "Add these tests" }));
  expect(await screen.findByLabelText("Input of test 4")).toHaveValue("2\n5 6\n");
});

test("a class without Python can't be tested, and says why", async () => {
  const saved = exampleClass();
  saved.submissions = saved.submissions.map((s) => ({ ...s, files: s.files.map((f) => ({ ...f, path: "Main.kt" })) }));
  await open({ settings, results: null }, saved);
  expect(runButton()).toBeDisabled();
  expect(runButton()).toHaveAccessibleDescription("Nobody in this class used a language that can be run here: Python, JavaScript, TypeScript, Java, C or C++.");
});

test("the teacher is told what running means, sees progress and the results", async () => {
  let finish = (_: TestResults) => {};
  vi.mocked(tester.runTests).mockImplementation((_, __, { onProgress }) => {
    onProgress(1, 3);
    return new Promise((resolve) => (finish = resolve));
  });
  await open({ settings, results: null });
  expect(screen.getByText(/They can't reach your files, saved classes or the internet/)).toBeVisible();
  await user.click(runButton());
  expect(await screen.findByText("1 of 3 programs tested")).toBeVisible();
  expect(screen.getByLabelText("Input of test 1")).toBeDisabled();
  const closing = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(closing);
  expect(closing.defaultPrevented).toBe(true);

  await user.click(screen.getByRole("tab", { name: "Groups" })); // looking around doesn't stop it
  await act(async () => finish(exampleTests().results!));
  await user.click(screen.getByRole("tab", { name: "Tests" }));
  expect(await screen.findByText(/3 run · 1 not run/)).toBeVisible();
  expect((await getTests("c1"))!.results).toEqual(exampleTests().results);
  expect(screen.queryByText(/They can't reach your files/)).toBeNull();
});

test("stopping keeps what is finished", async () => {
  vi.mocked(tester.runTests).mockImplementation((_, __, { signal }) => new Promise((resolve) =>
    signal.addEventListener("abort", () => resolve({ ...exampleTests().results!, complete: false }))));
  await open({ settings, results: null });
  await user.click(runButton());
  await user.click(await screen.findByRole("button", { name: "Stop" }));
  expect(await screen.findByText(/This run was stopped, so some students are missing/)).toBeVisible();
});

test("leaving the class page keeps the run going, and its results are saved when it finishes", async () => {
  let finish = (_: TestResults) => {};
  let signal!: AbortSignal;
  vi.mocked(tester.runTests).mockImplementation((_, __, options) => {
    signal = options.signal;
    return new Promise((resolve) => {
      finish = resolve;
      signal.addEventListener("abort", () => resolve({ ...exampleTests().results!, complete: false }));
    });
  });
  await open({ settings, results: null });
  await user.click(runButton());
  await screen.findByRole("button", { name: "Stop" });
  await act(async () => void (window.location.hash = "#/class/c1/pair/0"));
  await screen.findByRole("heading", { name: "Why these two?" });
  await act(async () => void (window.location.hash = "#/tools/batch"));
  await screen.findByText("Saved classes");
  expect(signal.aborted).toBe(false);
  await act(async () => finish(exampleTests().results!));
  await waitFor(async () => expect((await getTests("c1"))!.results).toEqual(exampleTests().results));
  await act(async () => void (window.location.hash = "#/class/c1"));
  await user.click(await screen.findByRole("tab", { name: "Tests" }));
  expect(await screen.findByText(/3 run · 1 not run/)).toBeVisible();
});

test("while one class runs its tests, another class waits, and says why", async () => {
  vi.mocked(tester.runTests).mockImplementation((_, __, { signal }) =>
    new Promise((resolve) => signal.addEventListener("abort", () => resolve({ ...exampleTests().results!, complete: false }))));
  await putClass(exampleClass("c2"));
  await putTests("c2", { settings, results: null });
  await open({ settings, results: null });
  await user.click(runButton());
  await screen.findByRole("button", { name: "Stop" });
  await act(async () => void (window.location.hash = "#/class/c2"));
  await user.click(await screen.findByRole("tab", { name: "Tests" }));
  expect(runButton()).toBeDisabled();
  expect(runButton()).toHaveAccessibleDescription("Tests are running for Lab 4: sorting. Wait for them to finish, or stop them there.");
  expect(screen.getByLabelText("Input of test 1")).toBeEnabled(); // only the class being run is locked
});

test("a run that fails says why, and can be tried again", async () => {
  vi.mocked(tester.runTests).mockRejectedValue(new tester.TesterError("Python could not be started"));
  await open({ settings, results: null });
  await user.click(runButton());
  expect(await screen.findByRole("alert")).toHaveTextContent("Python could not be started");
  expect(runButton()).toBeEnabled();
});

test("each result can be heard and opened", async () => {
  await open();
  const table = screen.getByRole("table", { name: /Results/ });
  expect(within(table).getByText("asha, test 1: wrong")).toBeInTheDocument();
  expect(within(table).getByText("chitra, test 1: right")).toBeInTheDocument();
  expect(within(table).getByText("asha, test 2: no answer to compare with")).toBeInTheDocument();
  expect(within(table).getByText((_, e) => e?.className === "sr-text" && e.textContent === "bilal, test 2: ValueError: x (line 2)"))
    .toBeInTheDocument();
  await user.click(within(table).getByRole("button", { name: "asha" }));
  const details = within(table).getByRole("group", { name: "What asha's program did" });
  expect(details).toHaveTextContent(/Test 1.*Input.*5.*Expected, from you.*10.*Answer.*11/s);
  expect(screen.getByText("dev")).toBeVisible();
  expect(screen.getByText("No Python file")).toBeVisible();
});

test("output is only ever text, with invisible characters marked and long output cut", async () => {
  const tests = exampleTests();
  tests.results!.students[0].cases[0].output = `<img src=x onerror=alert(1)>a‮b\u0000${"x".repeat(5000)}`;
  const { container } = await open(tests);
  await user.click(screen.getByRole("button", { name: "asha" }));
  const shown = screen.getByText(/<img src=x/);
  expect(shown).toHaveTextContent("onerror=alert(1)>a·b·xxx");
  expect(container.querySelector("main img")).toBeNull();
  expect(shown.textContent).toHaveLength(2000);
  await user.click(screen.getByRole("button", { name: "Show all" }));
  expect(screen.getByText(/<img src=x/).textContent!.length).toBeGreaterThan(5000);
});

test("results are marked as old once a test changes", async () => {
  await open();
  const old = "The tests have changed since this run. Run them again.";
  expect(screen.queryByText(old)).toBeNull();
  await user.type(screen.getByLabelText("Expected answer of test 2"), "0");
  expect(screen.getByText(old)).toBeVisible();
});

test("a shared mistake leads to the pair", async () => {
  await open();
  const shared = screen.getByRole("region", { name: "Pairs that share a rare wrong answer" });
  expect(shared).toHaveTextContent("which 2 of 9 programs gave");
  expect(within(shared).getByRole("link", { name: "asha and bilal" })).toHaveAttribute("href", "#/class/c1/pair/0");
});

test("the teacher picks the file where it isn't clear", async () => {
  const saved = exampleClass();
  saved.submissions[2] = { ...saved.submissions[2], files: [{ path: "one.py", text: "" }, { path: "two.py", text: "" }] };
  await open({ settings, results: null }, saved);
  await user.selectOptions(screen.getByLabelText("Which file starts chitra's program?"), "two.py");
  await waitFor(async () => expect((await savedSettings())!.main).toEqual({ chitra: "two.py" }));
});

test("changes made in another tab appear", async () => {
  await open();
  const channel = new BroadcastChannel("codedna-tests");
  channel.postMessage({ classId: "c1", settings: { ...settings, tests: [{ input: "from the other tab", expected: null }] }, from: "another" });
  channel.close();
  expect(await screen.findByDisplayValue("from the other tab")).toBeVisible();
});

test("coming back from a pair returns to the tests, but a new visit starts at the review list", async () => {
  await open();
  await user.click(screen.getByRole("link", { name: "asha and bilal" }));
  await act(async () => void (window.location.hash = "#/class/c1"));
  expect(await screen.findByRole("tab", { name: "Tests" })).toHaveAttribute("aria-selected", "true");
  await act(async () => void (window.location.hash = "#/tools/batch"));
  await screen.findByText("Saved classes");
  await act(async () => void (window.location.hash = "#/class/c1"));
  expect(await screen.findByRole("tab", { name: /To review/ })).toHaveAttribute("aria-selected", "true");
});

test("a new test is ready to type in", async () => {
  await open({ settings, results: null });
  await user.click(screen.getByRole("button", { name: "Add a test" }));
  expect(screen.getByLabelText("Input of test 3")).toHaveFocus();
});

test("words and hidden characters from students' programs stay inside code, apart from the page's own wording", async () => {
  const tests = exampleTests();
  const results = tests.results!;
  results.students[0].cases[0].output = "Files copied: 3\u202e";
  results.students[1].cases[1].message = "NameError: name 'copied' is not defined\u202e (line 1)";
  results.shared[0].text = 'Both gave the same wrong answer on 1 of 2 tests. Test 1: "Files copied \u202ex", which 2 of 9 programs gave. Wrong is judged against your answers. One misunderstanding can lead to the same mistake.';
  const { container } = await open(tests);
  await user.click(screen.getByRole("button", { name: "asha" }));
  await user.click(screen.getByRole("button", { name: "bilal" }));
  const main = container.querySelector("main")!;
  expect(main.textContent).toContain("copied");
  expect(main.textContent).not.toContain("\u202e");
  const page = main.cloneNode(true) as HTMLElement;
  page.querySelectorAll("code, [data-claims]").forEach((e) => e.remove());
  expect(page.textContent).not.toContain("copied");
  expect(page.textContent).toContain("which 2 of 9 programs gave");
});

test("a name with spaces still opens its own details, and a cut output says so", async () => {
  const tests = exampleTests();
  tests.results!.students[0].name = "asha k";
  tests.results!.students[0].cases[0] = { ...tests.results!.students[0].cases[0], output: "x".repeat(2000), cut: true };
  await open(tests);
  const name = screen.getByRole("button", { name: "asha k" });
  await user.click(name);
  const details = document.getElementById(name.getAttribute("aria-controls")!);
  expect(details).toHaveAccessibleName("What asha k's program did");
  expect(within(details!).getByText(/Only the first 2,000 characters were kept/)).toBeVisible();
});
