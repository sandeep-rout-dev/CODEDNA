import "fake-indexeddb/auto";
import { openDB } from "idb";
import { beforeEach, expect, test, vi } from "vitest";
import { pairKey } from "../engine/types";
import { changeReview, deleteClass, deleteTemplate, getClass, getReviews, getTests, isUnsaved, listClasses, listTemplates, markBackedUp, needsBackup, onReview, onTests,
         openStore, OtherTabError, putClass, putReview, putTemplate, putTestResults, putTests, putTestSettings, saveAgain, StorageFullError,
         unsavedWork } from "./db";
import { exampleClass, exampleTests, result, review, settings } from "./example";

beforeEach(async () => {
  for (const c of await listClasses()) await deleteClass(c.id);
});

const AB = pairKey("asha", "bilal");
const AC = pairKey("asha", "chitra");

test("a class is saved and listed, newest first, without loading its code", async () => {
  await putClass(exampleClass("c1"));
  await putClass({ ...exampleClass("c2"), title: "Lab 5", createdAt: "2026-04-02T08:00:00.000Z" });
  expect(await getClass("c1")).toEqual(exampleClass("c1"));
  const list = await listClasses();
  expect(list.map((c) => [c.id, c.title, c.count])).toEqual([["c2", "Lab 5", 4], ["c1", "Lab 4: sorting", 4]]);
  expect(list[0]).not.toHaveProperty("submissions");
  expect(await getClass("nope")).toBeUndefined();
});

test("reviews saved from two connections to different pairs both survive", async () => {
  await putClass(exampleClass());
  const [one, two] = [await openStore(), await openStore()]; // two tabs
  await Promise.all([putReview("c1", AB, review("followup", "line 30"), one),
                     putReview("c1", AC, review("clear"), two)]);
  expect(await getReviews("c1")).toEqual({ [AB]: review("followup", "line 30"), [AC]: review("clear") });
});

test("replacing a class's result keeps its reviews", async () => {
  await putClass(exampleClass());
  await putReview("c1", AB, review("looked"));
  await putClass({ ...exampleClass(), result: { ...result, engineVersion: "0.3.0" } });
  expect((await getClass("c1"))!.result!.engineVersion).toBe("0.3.0");
  expect(await getReviews("c1")).toEqual({ [AB]: review("looked") });
});

test("deleting a class deletes its reviews and no others", async () => {
  await putClass(exampleClass("c1"));
  await putClass(exampleClass("c2"));
  await putReview("c1", AB, review("looked"));
  await putReview("c2", AB, review("clear"));
  await deleteClass("c1");
  expect(await getClass("c1")).toBeUndefined();
  expect(await getReviews("c1")).toEqual({});
  expect(await getReviews("c2")).toEqual({ [AB]: review("clear") });
});

test("a backup is needed after a change, and when the browser may delete the class", async () => {
  await putClass(exampleClass());
  const info = async () => (await listClasses())[0];
  expect(needsBackup(await info(), true)).toBe(false); // kept permanently
  expect(needsBackup(await info(), false)).toBe(true); // may be deleted, never backed up
  await markBackedUp("c1");
  expect(needsBackup(await info(), false)).toBe(false);
  await new Promise((r) => setTimeout(r, 5));
  await putReview("c1", AB, review("looked"));
  expect(needsBackup(await info(), true)).toBe(true);
});

const fullDisk = () => vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
  throw new DOMException("full", "QuotaExceededError");
});

test("a class that doesn't fit is kept in memory, with its reviews, until there is room", async () => {
  const put = fullDisk();
  await expect(putClass(exampleClass())).rejects.toThrow(StorageFullError);
  expect(isUnsaved("c1")).toBe(true);
  expect(await getClass("c1")).toEqual(exampleClass());
  expect(await listClasses()).toMatchObject([{ id: "c1", count: 4, unsaved: true }]);
  const heard = new Promise((resolve) => { const stop = onReview((m) => { stop(); resolve(m); }); });
  await changeReview("c1", AB, { note: "hello", was: [""] });
  expect(await heard).toMatchObject({ key: AB, review: { note: "hello" } });
  expect((await getReviews("c1"))[AB].note).toBe("hello");
  expect(unsavedWork()).toBe(true);
  await markBackedUp("c1");
  expect(unsavedWork()).toBe(false);
  await expect(saveAgain("c1")).rejects.toThrow(StorageFullError);
  put.mockRestore();
  await saveAgain("c1");
  expect(isUnsaved("c1")).toBe(false);
  expect((await (await openStore()).get("classes", "c1"))!.submissions).toHaveLength(4);
  expect((await getReviews("c1"))[AB].note).toBe("hello");
});

test("a class that doesn't fit can be deleted", async () => {
  const put = fullDisk();
  await putClass(exampleClass()).catch(() => {});
  put.mockRestore();
  await deleteClass("c1");
  expect(await getClass("c1")).toBeUndefined();
  expect(unsavedWork()).toBe(false);
});

test("a full disk gives StorageFullError and leaves the saved version intact", async () => {
  await putClass(exampleClass());
  await putReview("c1", AB, review("looked", "before"));
  const put = fullDisk();
  await expect(putClass({ ...exampleClass(), title: "Changed" })).rejects.toThrow(StorageFullError);
  expect((await getReviews("c1"))[AB].note).toBe("before"); // the newer class keeps the notes
  put.mockRestore();
  expect((await (await openStore()).get("info", "c1"))!.title).toBe("Lab 4: sorting");
});

test("a review that doesn't fit gives StorageFullError", async () => {
  await putClass(exampleClass());
  const put = fullDisk();
  await expect(putReview("c1", AB, review("looked"))).rejects.toThrow(StorageFullError);
  put.mockRestore();
});

test("a review cut off by closing the tab is recovered the next time", async () => {
  await putClass(exampleClass());
  const closing = { transaction: () => { throw new Error("the page is gone"); } } as never;
  await putReview("c1", AB, review("followup", "typed just before closing"), closing).catch(() => {});
  expect(await getReviews("c1")).toEqual({ [AB]: review("followup", "typed just before closing") });
  expect(localStorage).toHaveLength(0); // now saved properly
});

test("recovery never replaces a newer review, and a finished save leaves nothing behind", async () => {
  await putClass(exampleClass());
  const closing = { transaction: () => { throw new Error("the page is gone"); } } as never;
  await putReview("c1", AB, { ...review("looked", "old"), updatedAt: "2026-03-01T00:00:00.000Z" }, closing).catch(() => {});
  const left = localStorage.key(0)!;
  const content = localStorage.getItem(left)!;
  await putReview("c1", AB, review("clear", "new"));
  expect(localStorage).toHaveLength(0);
  localStorage.setItem(left, content);
  expect((await getReviews("c1"))[AB].note).toBe("new");
});

test("deleting a class also deletes reviews waiting to be recovered", async () => {
  await putClass(exampleClass());
  const closing = { transaction: () => { throw new Error("the page is gone"); } } as never;
  await putReview("c1", AB, review("looked", "secret"), closing).catch(() => {});
  expect(localStorage).toHaveLength(1);
  await deleteClass("c1");
  expect(localStorage).toHaveLength(0);
});

test("an older save that finishes late doesn't drop a newer review that is still waiting", async () => {
  await putClass(exampleClass());
  const closing = { transaction: () => { throw new Error("the page is gone"); } } as never;
  const older = putReview("c1", AB, review("looked", "older"));
  await putReview("c1", AB, { ...review("looked", "newer"), updatedAt: "2026-03-03T00:00:00.000Z" }, closing).catch(() => {});
  await older;
  expect((await getReviews("c1"))[AB].note).toBe("newer");
});

test("a mark set in one tab keeps the note written in another", async () => {
  await putClass(exampleClass());
  await changeReview("c1", AB, { note: "from tab 2", was: [""] });
  await changeReview("c1", AB, { status: "looked" });
  expect((await getReviews("c1"))[AB]).toMatchObject({ status: "looked", note: "from tab 2" });
});

test("two notes written over the same text are both kept, and typing on doesn't repeat them", async () => {
  await putClass(exampleClass());
  await changeReview("c1", AB, { note: "tab 2 says", was: [""] });
  await changeReview("c1", AB, { note: "tab 1", was: [""] });
  expect((await getReviews("c1"))[AB].note).toBe("tab 1\n\nAlso written in another tab:\ntab 2 says");
  await changeReview("c1", AB, { note: "tab 1 goes on", was: ["tab 1"] });
  expect((await getReviews("c1"))[AB].note).toBe("tab 1 goes on\n\nAlso written in another tab:\ntab 2 says");
});

test("an ordinary edit, also one that empties the note, replaces it", async () => {
  await putClass(exampleClass());
  await changeReview("c1", AB, { note: "first", was: [""] });
  await changeReview("c1", AB, { note: "", was: ["first"] });
  expect((await getReviews("c1"))[AB].note).toBe("");
});

test("a mark and a note that were both cut off are both recovered, without repeating text", async () => {
  await putClass(exampleClass());
  const closing = { transaction: () => { throw new Error("the page is gone"); } } as never;
  await changeReview("c1", AB, { note: "a", was: [""] });
  await changeReview("c1", AB, { status: "followup" }, closing).catch(() => {});
  await changeReview("c1", AB, { note: "ab", was: ["a"] }, closing).catch(() => {});
  await changeReview("c1", AB, { note: "abc", was: ["ab"] }, closing).catch(() => {});
  expect((await getReviews("c1"))[AB]).toMatchObject({ status: "followup", note: "abc" });
  expect(localStorage).toHaveLength(0);
});

test("other tabs are told what was saved", async () => {
  await putClass(exampleClass());
  const heard = new Promise((resolve) => { const stop = onReview((m) => { stop(); resolve(m); }); });
  await changeReview("c1", AB, { status: "clear" });
  expect(await heard).toMatchObject({ classId: "c1", key: AB, review: { status: "clear", note: "" } });
});

test("a late note doesn't bring back part of a deleted class", async () => {
  await putClass(exampleClass());
  await deleteClass("c1");
  await changeReview("c1", AB, { note: "late", was: [""] });
  expect(await getReviews("c1")).toEqual({});
});

// ---- tests and their results ------------------------------------------------------

test("tests are saved beside the class and need a backup", async () => {
  await putClass(exampleClass());
  expect(await getTests("c1")).toBeNull();
  await markBackedUp("c1");
  await new Promise((r) => setTimeout(r, 5));
  await putTests("c1", exampleTests());
  expect(await getTests("c1")).toEqual(exampleTests());
  expect(needsBackup((await listClasses())[0], true)).toBe(true);
  await putClass({ ...exampleClass(), title: "Compared again" });
  expect(await getTests("c1")).toEqual(exampleTests());
});

test("deleting a class deletes its tests, and a late save doesn't bring them back", async () => {
  await putClass(exampleClass());
  await putTests("c1", exampleTests());
  await deleteClass("c1");
  await putTests("c1", exampleTests());
  expect(await getTests("c1")).toBeNull();
});

test("a class that doesn't fit keeps its tests in memory until there is room", async () => {
  await putClass(exampleClass());
  await putTests("c1", exampleTests());
  const put = fullDisk();
  await expect(putClass({ ...exampleClass(), title: "Changed" })).rejects.toThrow(StorageFullError);
  expect(await getTests("c1")).toEqual(exampleTests());
  const changed = { ...exampleTests(), results: null };
  await putTests("c1", changed);
  expect(await getTests("c1")).toEqual(changed);
  put.mockRestore();
  await saveAgain("c1");
  expect(await getTests("c1")).toEqual(changed);
  expect(await (await openStore()).get("results", "c1")).toBeUndefined();
});

test("tests that don't fit give StorageFullError", async () => {
  await putClass(exampleClass());
  const put = fullDisk();
  await expect(putTests("c1", exampleTests())).rejects.toThrow(StorageFullError);
  put.mockRestore();
});

test("other tabs are told about changed tests", async () => {
  await putClass(exampleClass());
  const heard = new Promise((resolve) => { const stop = onTests((m) => { stop(); resolve(m); }); });
  await putTests("c1", exampleTests());
  expect(await heard).toMatchObject({ classId: "c1", ...exampleTests(), from: expect.any(String) });
});

test("typing a test saves only the tests, and a run saves only its results", async () => {
  await putClass(exampleClass());
  await putTests("c1", exampleTests());
  const typed = { ...settings, seconds: 9 };
  const spy = vi.spyOn(IDBObjectStore.prototype, "put");
  await putTestSettings("c1", typed);
  expect(spy.mock.contexts.map((store) => (store as IDBObjectStore).name)).not.toContain("results");
  expect(JSON.stringify(spy.mock.calls)).not.toContain("asha");
  expect(await getTests("c1")).toEqual({ settings: typed, results: exampleTests().results });
  spy.mockClear();
  const results = { ...exampleTests().results!, ranAt: "2026-04-01T00:00:00.000Z" };
  await putTestResults("c1", results);
  expect(spy.mock.contexts.map((store) => (store as IDBObjectStore).name)).not.toContain("tests");
  expect(await getTests("c1")).toEqual({ settings: typed, results });
  spy.mockRestore();
});

test("tabs hear typed tests without the results, and this tab hears a finished run too", async () => {
  await putClass(exampleClass());
  const heard: object[] = [];
  const stop = onTests((m) => heard.push(m));
  const channel = new BroadcastChannel("codedna-tests");
  const elsewhere: object[] = [];
  channel.onmessage = ({ data }) => elsewhere.push(data);
  await putTestSettings("c1", settings);
  await putTestResults("c1", exampleTests().results!);
  await new Promise((r) => setTimeout(r, 20));
  stop();
  channel.close();
  expect(elsewhere).toEqual([
    { classId: "c1", settings, from: expect.any(String) },
    { classId: "c1", results: exampleTests().results, from: expect.any(String) },
  ]);
  expect(heard).toContainEqual({ classId: "c1", results: exampleTests().results, from: expect.any(String) });
});

test("a class that doesn't fit keeps typed tests and results in memory", async () => {
  await putClass(exampleClass());
  const put = fullDisk();
  await expect(putClass({ ...exampleClass(), title: "Changed" })).rejects.toThrow(StorageFullError);
  await putTestSettings("c1", settings);
  await putTestResults("c1", exampleTests().results!);
  expect(await getTests("c1")).toEqual(exampleTests());
  put.mockRestore();
  await saveAgain("c1");
  expect(await getTests("c1")).toEqual(exampleTests());
});

test("results saved by the second version are moved, and deleting a class deletes them", async () => {
  const old = await openDB("second", 2, {
    upgrade(db) {
      db.createObjectStore("classes", { keyPath: "id" });
      db.createObjectStore("info", { keyPath: "id" });
      db.createObjectStore("reviews", { keyPath: ["classId", "key"] });
      db.createObjectStore("tests", { keyPath: "classId" });
    },
  });
  await old.put("tests", { classId: "c1", tests: exampleTests() });
  await old.put("tests", { classId: "c2", tests: { settings, results: null } });
  old.close();
  const db = await openStore("second");
  expect(await db.get("tests", "c1")).toEqual({ classId: "c1", settings });
  expect(await db.get("results", "c1")).toEqual({ classId: "c1", results: exampleTests().results });
  expect(await db.get("tests", "c2")).toEqual({ classId: "c2", settings });
  expect(await db.get("results", "c2")).toBeUndefined();
  db.close();
  await putClass(exampleClass());
  await putTests("c1", exampleTests());
  await deleteClass("c1");
  expect(await (await openStore()).get("results", "c1")).toBeUndefined();
});

const version1 = async () => {
  const old = await openDB("older", 1, {
    upgrade(db) {
      db.createObjectStore("classes", { keyPath: "id" });
      db.createObjectStore("info", { keyPath: "id" });
      db.createObjectStore("reviews", { keyPath: ["classId", "key"] });
    },
  });
  await old.put("info", { id: "c1", title: "From last month" });
  await old.put("reviews", { classId: "c1", key: AB, review: review("looked", "kept") });
  return old;
};

test("classes and notes saved by the first version are still there", async () => {
  const old = await version1();
  // A tab that still runs the first version holds the database open.
  await expect(openStore("older")).rejects.toThrow(OtherTabError);
  old.close();
  const db = await openStore("older");
  expect((await db.get("info", "c1"))!.title).toBe("From last month");
  expect((await db.get("reviews", ["c1", AB]))!.review.note).toBe("kept");
  expect(await db.getAll("tests")).toEqual([]);
  expect(await db.getAll("results")).toEqual([]);
  db.close();
});

test("templates are saved, replaced and deleted, and the third version's data is kept", async () => {
  const old = await openDB("third", 3, {
    upgrade(db) {
      for (const [name, keyPath] of [["classes", "id"], ["info", "id"], ["reviews", ["classId", "key"]], ["tests", "classId"], ["results", "classId"]] as const)
        db.createObjectStore(name, { keyPath: keyPath as string });
    },
  });
  await old.put("tests", { classId: "c1", settings });
  await old.put("results", { classId: "c1", results: exampleTests().results });
  old.close();
  const db = await openStore("third");
  expect(await db.get("tests", "c1")).toEqual({ classId: "c1", settings });
  expect(await db.get("results", "c1")).toEqual({ classId: "c1", results: exampleTests().results });
  expect(await db.getAll("templates")).toEqual([]);
  db.close();
  const one = { id: "t1", name: "Lab", files: [{ path: "a.py", text: "x" }], createdAt: "2026-01-01T00:00:00.000Z" };
  await putTemplate(one);
  await putTemplate({ ...one, name: "Lab 2" });
  expect((await listTemplates()).map((t) => t.name)).toEqual(["Lab 2"]);
  await deleteTemplate("t1");
  expect(await listTemplates()).toEqual([]);
});
