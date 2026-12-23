import "fake-indexeddb/auto";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strToU8, zipSync } from "fflate";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { deleteClass, listClasses, putClass } from "../store/db";
import { exampleClass } from "../store/example";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();
beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
});
async function open() {
  window.location.hash = "#/tools/batch";
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}
const zip = (name: string, ...people: string[]) =>
  new File([zipSync(Object.fromEntries(people.map((p) => [`${p}/a.py`, strToU8("x = 1\n")]))) as BlobPart], name);
const add = (file: File) => user.upload(screen.getByLabelText("Choose files"), file);

test("the page moves to what was found, each time files are added", async () => {
  await open();
  await add(zip("Lab 4.zip", "asha", "bilal"));
  expect(await screen.findByRole("heading", { name: "Found 2 submissions" })).toHaveFocus();
  await add(zip("Lab 5.zip", "asha", "bilal", "dev"));
  expect(await screen.findByRole("heading", { name: "Found 3 submissions" })).toHaveFocus();
  expect(screen.getByLabelText("Class name")).toHaveValue("Lab 5"); // it came from the files, so other files change it
  await user.type(screen.getByLabelText("Class name"), " mine");
  await add(zip("Lab 6.zip", "asha", "bilal"));
  await screen.findByRole("heading", { name: "Found 2 submissions" });
  expect(screen.getByLabelText("Class name")).toHaveValue("Lab 5 mine");
});

test("names that clash are counted beside Compare, and one press goes to the first", async () => {
  await open();
  await add(zip("Lab 4.zip", "asha", "bilal", "Bilal"));
  expect(await screen.findByText(/2 names need correcting first/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Show the first one" }));
  const first = screen.getByLabelText("Name of submission 2");
  expect(first).toHaveFocus();
  expect(first).toHaveAccessibleDescription("Another submission has this name");
  await user.type(first, " K");
  expect(screen.getByRole("button", { name: "Compare 3 submissions" })).toBeEnabled();
});

test("a problem with the starter code or the times is shown beside it, and the times can be taken away", async () => {
  await open();
  await add(zip("Lab 4.zip", "asha", "bilal"));
  await user.upload(await screen.findByLabelText(/^Starter code/), new File(["hello"], "notes.txt"));
  const part = (name: string) => screen.getByRole("heading", { name }).parentElement!;
  expect(await within(part("Starter code (optional)")).findByRole("alert")).toHaveTextContent("no supported source files");
  await user.upload(screen.getByLabelText(/^Submission times/), new File([new Uint8Array([1, 0, 2])], "times.csv"));
  expect(await within(part("Submission times (optional)")).findByRole("alert")).toHaveTextContent("times.csv is not text");
  await user.upload(screen.getByLabelText(/^Submission times/), new File(["asha,2026-03-01 09:00"], "times.csv"));
  expect(await screen.findByText("1 of 2 submissions have a time.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Remove the times" }));
  expect(screen.getByText(/^A CSV file with a name and a time/)).toBeVisible();
});

test("only the newest saved classes are listed until all are asked for", async () => {
  for (let i = 1; i <= 6; i++) await putClass({ ...exampleClass(`c${i}`), title: `Lab ${i}`, createdAt: `2026-03-0${i}T08:00:00.000Z` });
  await open();
  const rows = () => within(screen.getByRole("region", { name: "Saved classes" })).getAllByRole("link", { name: /^Lab/ }).map((a) => a.textContent);
  await waitFor(() => expect(rows()).toEqual(["Lab 6", "Lab 5", "Lab 4", "Lab 3"]));
  await user.click(screen.getByRole("button", { name: "Show all 6 classes" }));
  expect(rows()).toHaveLength(6);
});
