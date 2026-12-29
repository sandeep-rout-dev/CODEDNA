import "fake-indexeddb/auto";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { strToU8, zipSync } from "fflate";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { labelled, MAX_PAIRS } from "../engine/earlier";
import { pairKey } from "../engine/types";
import { deleteClass, getClass, getEarlier, getReviews, listClasses, putClass } from "../store/db";
import { exampleClass, submissions, withEarlier } from "../store/example";
import { toFile } from "../store/saveFile";

vi.mock("../engine/pool", () => ({ warmUp: vi.fn(), Pool: {}, workerCount: () => 1 }));
const user = userEvent.setup();
beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
});
const open = (hash: string) => {
  window.location.hash = hash;
  render(<App />);
};
const zip = (...people: string[]) =>
  new File([zipSync(Object.fromEntries(people.map((p) => [`${p}/a.py`, strToU8("x = 1\n")]))) as BlobPart], "Lab.zip");

test("a class without earlier classes has no such list", async () => {
  await putClass(exampleClass());
  open("#/class/c1");
  await screen.findByRole("tab", { name: /To review/ });
  expect(screen.queryByRole("tab", { name: /Earlier classes/ })).toBeNull();
});

test("matches are listed apart, and the same name is said to be perhaps their own work", async () => {
  await putClass(withEarlier());
  open("#/class/c1");
  expect(await screen.findByRole("tab", { name: /To review/ })).toHaveTextContent("1"); // unchanged
  expect(screen.getByText(/1 pair to review · 2 from earlier classes/)).toBeVisible();
  await user.click(screen.getByRole("tab", { name: /Earlier classes/ }));
  const rows = within(screen.getByRole("tabpanel")).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent("Same name: may be their own work");
  expect(rows[1]).not.toHaveTextContent("Same name");
  expect(screen.getByText(/Compared with Lab 4, 2025 \(2\): 6 pairs/)).toBeVisible();
});

test("a match opens like any pair, with a mark and a report of its own, though the earlier class is gone", async () => {
  await putClass(withEarlier());
  open("#/class/c1/earlier/1");
  expect(await screen.findByRole("heading", { level: 1, name: "bilal and omar (Lab 4, 2025)" })).toBeVisible();
  expect(screen.getByText(/above what these two usually score between the two classes/)).toBeVisible();
  await user.click(screen.getByRole("radio", { name: "Follow up" }));
  const key = pairKey("bilal", "omar (Lab 4, 2025)");
  await waitFor(async () => expect((await getReviews("c1"))[key]?.status).toBe("followup"));
  await user.click(screen.getByRole("link", { name: "Report" }));
  expect(window.location.hash).toBe("#/class/c1/earlier/1/report");
  expect(await screen.findByRole("article")).toHaveTextContent("bilal and omar (Lab 4, 2025)");
});

test("an address with a match that isn't there says so", async () => {
  await putClass(exampleClass());
  open("#/class/c1/earlier/0");
  expect(await screen.findByRole("heading", { name: "No such pair" })).toBeVisible();
});

test("saved classes are offered, and a file can be added; the class remembers the choice", async () => {
  await putClass({ ...exampleClass("old"), title: "Lab 4, 2025" });
  open("#/tools/batch");
  await user.upload(await screen.findByLabelText("Choose files"), zip("asha", "bilal"));
  const list = await screen.findByRole("list", { name: "Earlier classes" });
  await user.click(within(list).getByRole("checkbox", { name: /Lab 4, 2025/ }));
  const file = new File([toFile({ ...exampleClass("f"), title: "Lab 4, 2024" }, {}, null) as BlobPart], "x.codedna");
  await user.upload(screen.getByLabelText(/^Earlier classes \(optional\)/), file);
  expect(await within(list).findByRole("checkbox", { name: /Lab 4, 2024/ })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Compare 2 submissions" }));
  await waitFor(() => expect(window.location.hash).toMatch(/^#\/class\//));
  const saved = (await getClass(window.location.hash.split("/")[2]))!;
  expect((await getEarlier(saved)).map((c) => c.title)).toEqual(["Lab 4, 2025", "Lab 4, 2024"]);
});

test("a file that is no class is refused beside the button", async () => {
  open("#/tools/batch");
  await user.upload(await screen.findByLabelText("Choose files"), zip("asha", "bilal"));
  await user.upload(await screen.findByLabelText(/^Earlier classes \(optional\)/), new File(["hello"], "x.codedna"));
  const part = screen.getByRole("heading", { name: "Earlier classes (optional)" }).parentElement!;
  expect(await within(part).findByRole("alert")).toHaveTextContent("not a CodeDNA class");
});

test("too many pairs are refused with the numbers, never skipped", async () => {
  const many = Array.from({ length: MAX_PAIRS / 2 }, (_, i) => ({ name: `p${i}`, files: [], submittedAt: null }));
  await putClass({ ...exampleClass("big"), title: "Everyone", submissions: many, result: null });
  open("#/tools/batch");
  await user.upload(await screen.findByLabelText("Choose files"), zip("asha", "bilal"));
  await user.click(await screen.findByRole("checkbox", { name: /Everyone/ }));
  expect(screen.getByText(/That makes 50,001 pairs, and the limit is 50,000. Choose fewer earlier classes./)).toBeVisible();
  expect(screen.getByRole("button", { name: "Compare 2 submissions" })).toBeDisabled();
  await user.click(screen.getByRole("checkbox", { name: /Everyone/ }));
  expect(screen.getByRole("button", { name: "Compare 2 submissions" })).toBeEnabled();
});

test("when an earlier class was deleted, the submissions that matched are used again", async () => {
  const [found] = await getEarlier(withEarlier());
  expect(found.title).toBe("Lab 4, 2025");
  expect(found.submissions.map((s) => s.name)).toEqual(["Asha", "omar"]);
});

test("names never clash, whatever people and classes are called", () => {
  const here = [{ ...submissions[0], name: "asha (Lab)" }];
  const old = { id: "x", title: "Lab", submissions: [submissions[0]], starter: [] };
  expect(labelled(here, [old, { ...old, id: "y" }]).map((s) => [s.name, s.group])).toEqual([["asha (Lab) 2", 0], ["asha (Lab) 3", 1]]);
});
