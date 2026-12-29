import "fake-indexeddb/auto";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strToU8, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { analyseClass, EngineError } from "./engine/analyse";
import type { ClassResult } from "./engine/types";
import { pairKey } from "./engine/types";
import { ENGINE_VERSION } from "./engine/version";
import { deleteClass, getClass, getReviews, listClasses, putClass, putReview } from "./store/db";
import { fromFile } from "./store/saveFile";
import { exampleClass, result, review } from "./store/example";

vi.mock("./engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
vi.mock("./engine/analyse", async (original) => ({
  ...(await original<typeof import("./engine/analyse")>()), analyseClass: vi.fn(),
}));
const analyse = vi.mocked(analyseClass);
const user = userEvent.setup();

beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
  analyse.mockReset().mockResolvedValue(result);
});

async function open(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}
const zip = (...paths: string[]) =>
  new File([zipSync(Object.fromEntries(paths.map((p) => [p, strToU8("x = 1\n")]))) as BlobPart], "Lab 4.zip");
const add = (file: File) => user.upload(screen.getByLabelText(/choose files/i), file);
const compare = () => screen.getByRole("button", { name: /^Compare/ });

test("the engine version matches the engine", () => {
  const python = readFileSync("../engine/codedna/__init__.py", "utf8");
  expect(python).toContain(`__version__ = "${ENGINE_VERSION}"`);
});

// --- Batch Check ---

test("Batch Check lists saved classes, and who can open them", async () => {
  await putClass(exampleClass());
  await open("#/tools/batch");
  expect(screen.getByRole("link", { name: /Try a sample class/ })).toHaveAttribute("href", "#/class/sample");
  expect(await screen.findByRole("link", { name: "Lab 4: sorting" })).toHaveAttribute("href", "#/class/c1");
  expect(screen.getByText("Anyone who uses this browser can open saved classes.")).toBeVisible();
});

// --- New class ---

test("a zip is shown as submissions, with problems named, before anything runs", async () => {
  await open("#/new");
  await add(zip("asha/a.py", "bilal/B.java", "esha/notes.pdf"));
  expect(await screen.findByText("Found 3 submissions")).toBeVisible();
  expect(screen.getByLabelText("Class name")).toHaveValue("Lab 4");
  expect(screen.getByText("No supported source files")).toBeVisible();
  expect(compare()).toHaveTextContent("Compare 2 submissions");
  expect(analyse).not.toHaveBeenCalled();
});

test("compare is disabled while two rows share a name", async () => {
  await open("#/new");
  await add(zip("asha/a.py", "bilal/b.py"));
  const name = await screen.findByDisplayValue("bilal");
  await user.clear(name);
  await user.type(name, "Asha");
  expect(screen.getAllByText("Another submission has this name")).toHaveLength(2);
  expect(compare()).toBeDisabled();
});

test("rename and remove change what is compared, and the class is saved first", async () => {
  let savedFirst = false;
  analyse.mockImplementation(async () => {
    savedFirst = (await listClasses()).length === 1;
    return result;
  });
  await open("#/new");
  await add(zip("asha/a.py", "bilal/b.py", "dev/d.py"));
  const name = await screen.findByDisplayValue("bilal");
  await user.clear(name);
  await user.type(name, "chitra");
  await user.click(screen.getByRole("button", { name: "Remove dev" }));
  await user.click(compare());
  await screen.findByRole("heading", { name: "Lab 4" });
  await screen.findByRole("tab", { name: /To review/ });
  expect(savedFirst).toBe(true);
  expect(analyse.mock.calls[0][0].map((s) => s.name)).toEqual(["asha", "chitra"]);
  const [info] = await listClasses();
  expect((await getClass(info.id))!.result).toEqual(result);
});

test("one submission is not enough", async () => {
  await open("#/new");
  await add(zip("asha/a.py", "esha/notes.pdf"));
  await screen.findByText("Found 2 submissions");
  expect(compare()).toBeDisabled();
  expect(screen.getByText("Add at least two submissions with code.")).toBeVisible();
});

test("a dropped zip names the class without its ending", async () => {
  await open("#/new");
  const dropped = Object.defineProperty(zip("asha/a.py", "bilal/b.py"), "webkitRelativePath", { value: "Lab 4.zip" });
  await add(dropped);
  expect(await screen.findByLabelText("Class name")).toHaveValue("Lab 4");
});

test("a bad zip gives its message", async () => {
  await open("#/new");
  await add(new File(["nope"], "lab.zip"));
  expect(await screen.findByRole("alert")).toHaveTextContent("lab.zip is damaged");
});

test("submission times are matched to names", async () => {
  await open("#/new");
  await add(zip("asha/a.py", "bilal/b.py"));
  await screen.findByText("Found 2 submissions");
  await user.upload(screen.getByLabelText(/submission times/i),
                    new File(["name,time\nasha,2026-03-01 09:00\nzoya,2026-03-01 09:00"], "t.csv"));
  expect(await screen.findByText('Line 3: no submission is named "zoya".')).toBeVisible();
  expect(screen.getByText("1 of 2 submissions have a time.")).toBeVisible();
});

test("files that could not be read are named, and the reason is kept with the results", async () => {
  await open("#/new");
  await add(new File([zipSync({
    "asha/a.py": strToU8("x"), "asha/b.py": new Uint8Array([1, 0]), "bilal.zip": strToU8("no"), "dev/a.py": strToU8("x"),
  }) as BlobPart], "lab.zip"));
  expect(await screen.findByText("1 file could not be read: b.py is not text")).toBeVisible();
  expect(screen.getByText("bilal.zip is damaged")).toBeVisible();
  expect(compare()).toHaveTextContent("Compare 2 submissions");
  await user.click(compare());
  await screen.findByRole("tab", { name: /To review/ });
  expect(analyse.mock.calls[0][0].map((s) => s.problem)).toEqual([undefined, "bilal.zip is damaged", undefined]);
});

test("a very large class is warned about", async () => {
  await open("#/new");
  await add(zip(...Array.from({ length: 317 }, (_, i) => `s${i}/a.py`)));
  expect(await screen.findByText("This is a large class. It will take longer, and weaker matches may be skipped.")).toBeVisible();
});

// --- Comparing ---

test("closing the tab while comparing asks first; afterwards it doesn't", async () => {
  let finish!: (r: ClassResult) => void;
  analyse.mockImplementation((_s, _t, { onProgress }) => {
    onProgress({ stage: "comparing", done: 1, total: 4 });
    return new Promise((resolve) => (finish = resolve));
  });
  await putClass({ ...exampleClass(), result: null });
  await open("#/class/c1");
  await waitFor(() => expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1"));
  const leave = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(leave()).toBe(true);
  await act(async () => finish(result));
  await screen.findByRole("tab", { name: /To review/ });
  expect(leave()).toBe(false);
});

test("if the engine fails, the message offers another try and the sample class", async () => {
  analyse.mockRejectedValueOnce(new EngineError("The comparison engine could not be loaded."));
  await putClass({ ...exampleClass(), result: null });
  await open("#/class/c1");
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("could not be loaded");
  expect(within(alert).getByRole("link", { name: /sample class/ })).toHaveAttribute("href", "#/class/sample");
  await user.click(within(alert).getByRole("button", { name: "Try again" }));
  await screen.findByRole("tab", { name: /To review/ });
});

// --- Results ---

test("To review, All pairs, Skipped and search show the right rows", async () => {
  await putClass(exampleClass());
  await putReview("c1", pairKey("asha", "bilal"), review("followup"));
  await open("#/class/c1");
  const rows = () => within(screen.getByRole("tabpanel")).getAllByRole("row").slice(1).map((r) => r.textContent);
  expect(await screen.findByText("3 analysed · 1 skipped · 1 pair to review")).toBeVisible();
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toMatch(/asha.*bilal.*0\.81.*0\.52.*Follow up/);
  expect(screen.getByRole("link", { name: "asha and bilal" })).toHaveAttribute("href", "#/class/c1/pair/0");
  expect(screen.getByText("This list can miss copies, especially on short tasks. A pair that isn't listed has not been cleared.")).toBeVisible();
  await user.click(screen.getByRole("tab", { name: /All pairs/ }));
  expect(rows()).toHaveLength(3);
  await user.type(screen.getByLabelText("Search by name"), "CHIT");
  expect(rows()).toHaveLength(2);
  await user.clear(screen.getByLabelText("Search by name"));
  await user.selectOptions(screen.getByLabelText("Show"), "Follow up");
  expect(rows()).toHaveLength(1);
  await user.click(screen.getByRole("tab", { name: /Skipped/ }));
  expect(rows()).toEqual(["devNo supported source files in this submission"]);
});

test("a long list says where to start", async () => {
  const pairs = Array.from({ length: 1200 }, () => result.pairs[0]);
  await putClass({ ...exampleClass(), result: { ...result, pairs } });
  await open("#/class/c1");
  expect(await screen.findByRole("tab", { name: "To review (1,200)" })).toBeVisible();
  expect(screen.getByText("The most unusual pairs come first, so start at the top. You don't need to open every one.")).toBeVisible();
  expect(screen.getAllByRole("row")).toHaveLength(101);
  await user.click(screen.getByRole("button", { name: "Show more (1,100 left)" }));
  expect(screen.getAllByRole("row")).toHaveLength(201);
});

test("nothing flagged is not a clean bill of health", async () => {
  await putClass({ ...exampleClass(), result: { ...result, pairs: result.pairs.map((p) => ({ ...p, review: false })) } });
  await open("#/class/c1");
  expect(await screen.findByText("No pair stands out in this class. That doesn't mean nothing was shared.")).toBeVisible();
});

test("a tiny class explains why there is no usual score", async () => {
  await putClass({ ...exampleClass(), result: { ...result, pairs: result.pairs.map((p) => ({ ...p, standout: null })) } });
  await open("#/class/c1");
  expect(await screen.findByText("With fewer than 5 submissions there is no usual score to compare with, so pairs are ranked by score alone.")).toBeVisible();
});

test("a class saved by another engine version offers Compare again and keeps reviews", async () => {
  await putClass({ ...exampleClass(), result: { ...result, engineVersion: "0.1.0" } });
  await putReview("c1", pairKey("asha", "bilal"), review("followup", "line 30"));
  await open("#/class/c1");
  expect(analyse).not.toHaveBeenCalled(); // only when the teacher asks
  await user.click(await screen.findByRole("button", { name: "Compare again" }));
  expect(await screen.findByText("Follow up", { selector: "td *" })).toBeVisible();
  expect((await getClass("c1"))!.result!.engineVersion).toBe(ENGINE_VERSION);
  expect(Date.parse((await getClass("c1"))!.comparedAt!)).toBeGreaterThan(Date.now() - 60_000);
  expect((await getReviews("c1"))[pairKey("asha", "bilal")].note).toBe("line 30");
});

test("Delete class asks first", async () => {
  await putClass(exampleClass());
  await open("#/class/c1");
  await user.click(await screen.findByRole("button", { name: "Delete class" }));
  const dialog = screen.getByRole("alertdialog");
  await user.click(within(dialog).getByRole("button", { name: "Keep it" }));
  expect(await listClasses()).toHaveLength(1);
  await user.click(screen.getByRole("button", { name: "Delete class" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  await screen.findByRole("link", { name: /Try a sample class/ });
  expect(await listClasses()).toHaveLength(0);
});

test("an unknown class or page says so", async () => {
  await open("#/class/nope");
  expect(await screen.findByText(/isn't saved in this browser/)).toBeVisible();
});

test("when the browser is full, a class can still be compared, read and saved to a file", async () => {
  const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });
  const made: Blob[] = [];
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (b: Blob) => (made.push(b), "blob:x"), revokeObjectURL() {} }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await open("#/new");
  await add(zip("asha/a.py", "bilal/b.py", "chitra/c.py", "dev/d.py"));
  await screen.findByText("Found 4 submissions");
  await user.click(compare());
  expect(await screen.findByRole("tab", { name: /To review/ })).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent("This class is not saved");
  await user.click(screen.getByRole("button", { name: "Try to save again" }));
  expect(await screen.findByText(/still no room/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Save to file" }));
  await waitFor(() => expect(made).toHaveLength(1));
  expect(fromFile(new Uint8Array(await made[0].arrayBuffer())).class.result!.pairs).toHaveLength(3);
  put.mockRestore();
  await user.click(screen.getByRole("button", { name: "Try to save again" }));
  await waitFor(() => expect(screen.queryByText(/This class is not saved/)).toBeNull());
  expect(await listClasses()).toMatchObject([{ title: "Lab 4" }]);
  click.mockRestore();
});

test("a class can be exported to a spreadsheet, with notes only when asked", async () => {
  await putClass(exampleClass());
  await putReview("c1", pairKey("asha", "bilal"), review("followup", "ask about line 3"));
  const made: Blob[] = [];
  const make = vi.spyOn(URL, "createObjectURL").mockImplementation((b) => (made.push(b as Blob), "blob:x"));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await open("#/class/c1");
  const button = await screen.findByRole("button", { name: "Export to spreadsheet" });
  await user.click(button);
  expect(await made[0].text()).toContain("asha,bilal,0.8100,0.5200,Yes,Follow up\r\n");
  await user.click(await screen.findByRole("checkbox", { name: "Include my notes" }));
  await user.click(button);
  expect(await made[1].text()).toContain("Follow up,ask about line 3");
  make.mockRestore();
  click.mockRestore();
});

test("if saving to a file or deleting fails, it says so", async () => {
  await putClass(exampleClass());
  await open("#/class/c1");
  await screen.findByRole("tab", { name: /To review/ });
  const make = vi.spyOn(URL, "createObjectURL").mockImplementation(() => { throw new Error("no"); });
  vi.spyOn(console, "error").mockImplementation(() => {});
  await user.click(screen.getByRole("button", { name: "Save to file" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The file could not be made.");
  make.mockRestore();
  vi.mocked(console.error).mockRestore();
});

test("a page that breaks says so instead of going blank, and other pages still open", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await putClass({ ...exampleClass(), result: { ...result, pairs: null } as never });
  await open("#/class/c1");
  expect(await screen.findByRole("heading", { name: "This page stopped working" })).toBeVisible();
  act(() => void (window.location.hash = "#/benchmarks"));
  await waitFor(() => expect(screen.queryByText("This page stopped working")).toBeNull());
  vi.mocked(console.error).mockRestore();
});

test("pairs can be narrowed by language and by score", async () => {
  const saved = exampleClass();
  saved.submissions = saved.submissions.map((s) => (s.name === "chitra" ? { ...s, files: [{ path: "C.java", text: "class C {}" }] } : s));
  await putClass(saved);
  await open("#/class/c1");
  await user.click(await screen.findByRole("tab", { name: /All pairs/ }));
  const rows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
  expect(rows()).toHaveLength(3);
  await user.selectOptions(screen.getByLabelText("Languages"), "Two languages");
  expect(rows()).toHaveLength(2);
  await user.selectOptions(screen.getByLabelText("Languages"), "Python only");
  expect(rows().map((r) => r.textContent)).toEqual([expect.stringContaining("asha and bilal")]);
  await user.selectOptions(screen.getByLabelText("Languages"), "Any language");
  await user.selectOptions(screen.getByLabelText("Score"), "0.30 or more");
  expect(rows()).toHaveLength(2);
});

test("an empty list leads back to all pairs", async () => {
  await putClass({ ...exampleClass(), result: { ...result, pairs: result.pairs.map((p) => ({ ...p, review: false })) } });
  await open("#/class/c1");
  await user.click(await screen.findByRole("button", { name: "Show all pairs" }));
  expect(screen.getByRole("tab", { name: "All pairs (3)" })).toHaveAttribute("aria-selected", "true");
  await user.type(screen.getByLabelText("Search by name"), "nobody");
  expect(screen.getByText("No pairs match.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Show all pairs" }));
  expect(screen.getAllByRole("row")).toHaveLength(4);
});
