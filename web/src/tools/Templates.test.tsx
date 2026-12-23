import "fake-indexeddb/auto";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strToU8, zipSync } from "fflate";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { analyseClass, starterLines } from "../engine/analyse";
import { deleteTemplate, listTemplates, putTemplate } from "../store/db";
import { result } from "../store/example";

vi.mock("../ui/CodeEditor", async () => ({ CodeEditor: (await import("../ui/FakeEditor")).FakeEditor }));
vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
vi.mock("../engine/analyse", async (original) => ({
  ...(await original<typeof import("../engine/analyse")>()), analyseClass: vi.fn(), starterLines: vi.fn(),
}));
const user = userEvent.setup();
const starter = { id: "t1", name: "Lab 4 starter", files: [{ path: "start.py", text: "def read(): pass\n" }], createdAt: "2026-03-01T00:00:00.000Z" };

beforeEach(async () => {
  for (const t of await listTemplates()) await deleteTemplate(t.id);
});
async function open(hash: string) {
  window.location.hash = hash;
  render(<App />);
  await screen.findByRole("heading", { level: 1 });
}

test("starter files are saved with a name, renamed and deleted", async () => {
  await open("#/tools/templates");
  expect(await screen.findByText(/No templates yet/)).toBeVisible();
  await user.upload(screen.getByLabelText("Add starter files"), [new File(["x = 1\n"], "start.py"), new File(["hello"], "notes.txt")]);
  const row = (await screen.findByLabelText("Name of template 1")).closest("li")!;
  expect(within(row).getByRole("textbox")).toHaveValue("start");
  expect(row).toHaveTextContent("1 file");
  expect((await listTemplates())[0].files).toEqual([{ path: "start.py", text: "x = 1\n" }]);
  await user.clear(within(row).getByLabelText("Name of template 1"));
  await user.type(within(row).getByLabelText("Name of template 1"), "Lab 5");
  await waitFor(async () => expect((await listTemplates())[0].name).toBe("Lab 5"));
  await user.click(await within(row).findByRole("button", { name: "Delete Lab 5" }));
  await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
  await waitFor(async () => expect(await listTemplates()).toEqual([]));
});

test("keeping a template gives the focus back to its button", async () => {
  await putTemplate(starter);
  await open("#/tools/templates");
  await user.click(await screen.findByRole("button", { name: "Delete Lab 4 starter" }));
  expect(screen.getByRole("button", { name: "Keep it" })).toHaveFocus();
  await user.click(screen.getByRole("button", { name: "Keep it" }));
  expect(screen.getByRole("button", { name: "Delete Lab 4 starter" })).toHaveFocus();
  expect(await listTemplates()).toHaveLength(1);
});

test("files without code can't be a template", async () => {
  await open("#/tools/templates");
  await user.upload(screen.getByLabelText("Add starter files"), new File(["hello"], "notes.txt"));
  expect(await screen.findByRole("alert")).toHaveTextContent("No supported source files");
});

test("the preview marks and counts the lines a template removes from one program", async () => {
  vi.mocked(starterLines).mockResolvedValue({ removed: [1], code: 3 });
  await putTemplate(starter);
  await open("#/tools/templates");
  await user.click(await screen.findByLabelText("One student's program"));
  await user.paste("def read(): pass\nx = 1\nprint(x)\n");
  await user.click(screen.getByRole("button", { name: "Show what it removes" }));
  expect(await screen.findByText("1 of 3 lines of code come from the template and are left out.")).toBeVisible();
  expect(vi.mocked(starterLines).mock.calls[0]).toEqual([{ path: "program.py", text: "def read(): pass\nx = 1\nprint(x)\n" }, starter.files]);
});

test("Batch Check uses a saved template as starter code", async () => {
  vi.mocked(analyseClass).mockResolvedValue(result);
  await putTemplate(starter);
  await open("#/tools/batch");
  await user.upload(screen.getByLabelText(/choose files/i),
                    new File([zipSync({ "asha/a.py": strToU8("x"), "bilal/b.py": strToU8("y") }) as BlobPart], "Lab 4.zip"));
  await user.selectOptions(await screen.findByLabelText("Use a saved template"), "Lab 4 starter");
  await user.click(screen.getByRole("button", { name: "Compare 2 submissions" }));
  await waitFor(() => expect(vi.mocked(analyseClass)).toHaveBeenCalled());
  expect(vi.mocked(analyseClass).mock.calls[0][1]).toEqual(starter.files);
});

test("a template chosen by mistake is named and can be taken away", async () => {
  vi.mocked(analyseClass).mockReset().mockResolvedValue(result);
  await putTemplate(starter);
  await open("#/tools/batch");
  await user.upload(screen.getByLabelText(/choose files/i),
                    new File([zipSync({ "asha/a.py": strToU8("x"), "bilal/b.py": strToU8("y") }) as BlobPart], "Lab 4.zip"));
  await user.selectOptions(await screen.findByLabelText("Use a saved template"), "Lab 4 starter");
  expect(screen.getByText(/^Lab 4 starter: 1 file will be left out/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Remove the starter code" }));
  await user.click(screen.getByRole("button", { name: "Compare 2 submissions" }));
  await waitFor(() => expect(vi.mocked(analyseClass)).toHaveBeenCalled());
  expect(vi.mocked(analyseClass).mock.calls[0][1]).toEqual([]);
});
