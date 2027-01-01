import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { compareBehaviour } from "../tester/behaviour";
import { makeInputs } from "../tester/runTests";
import type { JudgedCase } from "../tester/types";
import { BehaviourPanel } from "./Behaviour";

vi.mock("../engine/pool", () => ({ Pool: {} }));
vi.mock("../tester/behaviour", () => ({ compareBehaviour: vi.fn() }));
vi.mock("../tester/runTests", async (original) => ({
  ...(await original<typeof import("../tester/runTests")>()), makeInputs: vi.fn(),
}));
const user = userEvent.setup();
const compare = vi.mocked(compareBehaviour);
const make = vi.mocked(makeInputs);
const ok = (output: string): JudgedCase => ({ status: "ok", output, detail: "", path: null, line: null, passed: null, message: "" });
const crash: JudgedCase = { ...ok(""), status: "error", detail: "ValueError: x", message: "ValueError: x (line 1)" };
const py = (text: string) => ({ text, language: "python" as const, chosen: true });

beforeEach(() => {
  compare.mockReset();
  make.mockReset().mockResolvedValue({ inputs: ["1\n5\n", "2\n5 6\n"] });
});

test("both programs run on made inputs, and a difference is shown", async () => {
  compare.mockResolvedValue([
    { input: "1\n5\n", a: ok("5"), b: ok("5"), outcome: "same" }, { input: "2\n5 6\n", a: ok("6"), b: ok("7"), outcome: "different" }]);
  const heard = vi.fn();
  render(<BehaviourPanel a={py("a")} b={py("b")} onResult={heard} />);
  await user.click(screen.getByRole("button", { name: "Run both" }));
  expect(await screen.findByText("The same on 1 of 2 inputs")).toBeVisible();
  const different = screen.getByRole("list", { name: "Inputs where they differ" });
  expect(within(different).getAllByRole("listitem")).toHaveLength(1);
  expect(different).toHaveTextContent(/Input.*2 5 6.*A.*6.*B.*7/s);
  expect(heard).toHaveBeenLastCalledWith({ same: 1, total: 2 });
  expect(compare.mock.calls[0][2]).toEqual(["1\n5\n", "2\n5 6\n"]);
});

test("inputs can be typed, separated by an empty line", async () => {
  compare.mockResolvedValue([{ input: "1", a: ok("1"), b: ok("1"), outcome: "same" }, { input: "3", a: ok("1"), b: ok("1"), outcome: "same" }]);
  render(<BehaviourPanel a={py("a")} b={py("b")} onResult={() => {}} />);
  await user.click(screen.getByRole("radio", { name: "Type them myself" }));
  await user.type(screen.getByLabelText(/^Inputs, with an empty line between/), "1{Enter}2{Enter}{Enter}3");
  await user.click(screen.getByRole("button", { name: "Run both" }));
  await screen.findByText("The same on 2 of 2 inputs");
  expect(compare.mock.calls[0][2]).toEqual(["1\n2\n", "3\n"]);
  expect(make).not.toHaveBeenCalled();
});

test("Go can't run, and the panel says which program can't", () => {
  render(<BehaviourPanel a={{ text: "var x int", language: "go", chosen: true }} b={py("b")} onResult={() => {}} />);
  expect(screen.getByText("Only Python, JavaScript, TypeScript, Java, C and C++ programs can run in the browser. Program A is in Go.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Run both" })).toBeNull();
});

test("when both stop with an error on every input, the inputs are doubted, not the programs", async () => {
  compare.mockResolvedValue([{ input: "x", a: crash, b: crash, outcome: "failed" }]);
  const heard = vi.fn();
  render(<BehaviourPanel a={py("a")} b={py("b")} onResult={heard} />);
  await user.click(screen.getByRole("button", { name: "Run both" }));
  expect(await screen.findByText(/Both programs stopped with an error on every input/)).toBeVisible();
  expect(heard.mock.calls.every(([result]) => result === null)).toBe(true);
});

test("a problem with the description, or a failed run, is shown", async () => {
  make.mockResolvedValue({ problem: "Line 1: 5..1 is empty" });
  render(<BehaviourPanel a={py("a")} b={py("b")} onResult={() => {}} />);
  await user.click(screen.getByRole("button", { name: "Run both" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Line 1: 5..1 is empty");
  make.mockResolvedValue({ inputs: ["1\n"] });
  compare.mockRejectedValue(new Error("Program B could not be run: x"));
  await user.click(screen.getByRole("button", { name: "Run both" }));
  expect(await screen.findByText("Program B could not be run: x")).toBeVisible();
});

test("answers that differ only in words are not the same until the person says so", async () => {
  compare.mockResolvedValue([
    { input: "1", a: ok("1"), b: ok("1"), outcome: "same" }, { input: "3", a: ok("3 is odd"), b: ok("3 is even"), outcome: "words" },
    { input: "x", a: crash, b: crash, outcome: "failed" }]);
  const heard = vi.fn();
  render(<BehaviourPanel a={py("a")} b={py("b")} onResult={heard} />);
  await user.click(screen.getByRole("button", { name: "Run both" }));
  expect(await screen.findByText("The same on 1 of 3 inputs")).toBeVisible();
  expect(screen.getByText("On 1 input, the numbers are the same and only the words differ.")).toBeVisible();
  expect(screen.getByText("On 1 input, both programs stopped with an error, which is not counted as the same.")).toBeVisible();
  expect(screen.getByRole("list", { name: "Inputs where they differ" })).toHaveTextContent("3 is odd");
  await user.click(screen.getByLabelText("Count these as the same"));
  expect(screen.getByText("The same on 2 of 3 inputs")).toBeVisible();
  expect(heard).toHaveBeenLastCalledWith({ same: 2, total: 3 });
});
