import "fake-indexeddb/auto";
import { beforeEach, expect, test, vi } from "vitest";
import { pairKey } from "../engine/types";
import { deleteClass, getClass, getReviews, listClasses, markBackedUp, needsBackup, openStore, putClass,
         putReview, StorageFullError } from "./db";
import { exampleClass, result, review } from "./example";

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

test("a full disk gives StorageFullError and leaves the previous version intact", async () => {
  await putClass(exampleClass());
  const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("full", "QuotaExceededError");
  });
  await expect(putClass({ ...exampleClass(), title: "Changed" })).rejects.toThrow(StorageFullError);
  await expect(putReview("c1", AB, review("looked"))).rejects.toThrow(StorageFullError);
  put.mockRestore();
  expect((await getClass("c1"))!.title).toBe("Lab 4: sorting");
});
