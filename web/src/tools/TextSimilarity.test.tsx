import "fake-indexeddb/auto";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { compareEssays, EngineError } from "../engine/analyse";
import { essayClass } from "../store/example";
import { TextSimilarity } from "./TextSimilarity";

vi.mock("../engine/analyse", async (original) => ({ ...(await original<typeof import("../engine/analyse")>()), compareEssays: vi.fn() }));
const user = userEvent.setup();
const [, a, b] = [null, ...essayClass().submissions.map((s) => s.files[0].text)] as string[];
const detail = Object.values(essayClass().result!.details)[0];
beforeEach(() => void vi.mocked(compareEssays).mockReset().mockResolvedValue({ score: 0.6, signals: detail.signals!, detail, problems: {}, warnings: {} }));
const box = (name: string) => screen.getByRole("textbox", { name });

test("two texts are compared and shown with their passages; they can be changed again", async () => {
  render(<TextSimilarity />);
  expect(screen.getByRole("button", { name: "Compare" })).toBeDisabled();
  await user.click(box("Text A"));
  await user.paste(a);
  await user.click(box("Text B"));
  await user.paste(b);
  expect(screen.getByText("8 words")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Compare" }));
  expect(await screen.findByRole("img", { name: /^Similarity 0\.60\. 40% of A is also in B/ })).toBeVisible();
  expect(screen.getByRole("region", { name: "Text A's text" }).querySelector("mark")).toHaveTextContent("The river runs");
  await user.click(screen.getByRole("button", { name: "Change the texts" }));
  await user.type(box("Text A"), " More");
  expect(screen.getByText("The texts have changed since. Compare again.")).toBeVisible();
});

test("files fill the boxes, and one that can't be read is named without losing the other", async () => {
  render(<TextSimilarity />);
  await user.upload(screen.getByLabelText("Upload files"), [new File(["My words"], "a.txt"), new File([new Uint8Array([1, 0])], "b.txt")]);
  expect(await screen.findByRole("alert")).toHaveTextContent("b.txt is not text.");
  expect(box("Text A")).toHaveValue("My words");
  await user.upload(screen.getByLabelText("Upload files"), new File(["Other words"], "c.md"));
  await vi.waitFor(() => expect(box("Text B")).toHaveValue("Other words")); // into the empty box
});

test("what can't be compared, and an engine that doesn't load, are said in words", async () => {
  render(<TextSimilarity />);
  await user.click(screen.getByRole("button", { name: "Use an example" }));
  vi.mocked(compareEssays).mockResolvedValueOnce({ score: null, signals: null, detail: null, problems: { b: "There are no words in this text" }, warnings: {} });
  await user.click(screen.getByRole("button", { name: "Compare" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Text B: There are no words in this text.");
  vi.mocked(compareEssays).mockRejectedValueOnce(new EngineError("It could not be loaded."));
  await user.click(screen.getByRole("button", { name: "Compare" }));
  expect(await screen.findByText("It could not be loaded.")).toBeVisible();
});
