import "fake-indexeddb/auto";
import { openDB } from "idb";
import { beforeEach, expect, test, vi } from "vitest";
import { changeMark, deleteClass, getMarks, listClasses, needsBackup, onMarks, openStore, putClass, putMarks, putParts } from "../store/db";
import { exampleClass, exampleTests } from "../store/example";
import { fromFile, SaveFileError, toFile } from "../store/saveFile";
import type { TestResults } from "../tester/types";
import { copyParts, fromTests, given, type MarkBook, outOf, type Part, readPoints, show, sum, totalOf } from "./marks";

const tests: Extract<Part, { kind: "tests" }> = { id: "t", kind: "tests", name: "Tests", points: 10, each: null };
const style: Part = { id: "s", kind: "levels", name: "Style", points: 5, levels: [{ id: "g", name: "Good", points: 5 }, { id: "p", name: "Poor", points: 1.5 }] };
const talk: Part = { id: "n", kind: "number", name: "Talk", points: 5 };
const book = (marks: MarkBook["marks"] = {}): MarkBook => ({ parts: [tests, style, talk], marks });
const mark = (values: Record<string, number | string>, comment = "") => ({ values, comment, updatedAt: "2026-03-02T09:00:00.000Z" });

/** Four tests; the last has no answer from the teacher. */
const results = (passed: (boolean | null)[], change: Partial<TestResults> = {}): TestResults => {
  const example = exampleTests().results!;
  const teacher = { text: "1", from: "teacher" as const };
  return {
    ...example, settings: { ...example.settings, tests: passed.map(() => ({ input: "", expected: "1" })) }, references: [teacher, teacher, teacher, { text: "1", from: "majority" }],
    students: [{ name: "asha", passed: 0, cases: passed.map((p) => ({ ...example.students[0].cases[0], passed: p })) }], notRun: { dev: "No Python file" }, ...change,
  };
};

beforeEach(async () => {
  localStorage.clear();
  for (const c of await listClasses()) await deleteClass(c.id);
});

test("sums are exact, and shown without needless decimals", () => {
  expect(sum([0.1, 0.2, 0.7])).toBe(1);
  expect([show(7.5), show(8), show(1 / 3), show(0)]).toEqual(["7.5", "8", "0.33", "0"]);
  expect(outOf(book().parts)).toBe(20);
});

test.each([["7", 7], ["7.5", 7.5], [" 7,25 ", 7.25], ["10", 10], ["10.01", null], ["-1", null], ["7.555", null], ["1e1", null], ["", null], ["seven", null]])("%j is read as %j of 10", (typed, n) => {
  expect(readPoints(typed, 10)).toBe(n);
});

test("only tests with the teacher's answer count, and points can differ", () => {
  expect(fromTests(tests, results([true, false, true, false]), "asha")).toEqual({ points: 6.67, passed: 2, counted: 3 });
  expect(fromTests({ ...tests, each: [1, 3, 0, 9] }, results([true, false, true, true]), "asha")).toEqual({ points: 2.5, passed: 2, counted: 3 });
  expect(fromTests({ ...tests, each: [1, 3] }, results([true, true, true, null]), "asha")).toMatchObject({ points: 10 }); // the tests have changed since: all alike
});

test("a program that wasn't run gets no mark, and the reason", () => {
  const run = results([true, true, true, true]);
  const not_tried = { ...run.students[0], cases: run.students[0].cases.map((c, i) => (i ? { ...c, status: "not_tried" as const, passed: null } : c)) };
  const why = (r: TestResults | null, name = "asha", part = tests) => (fromTests(part, r, name) as { why: string }).why;
  expect(why(null)).toMatch(/haven't been run/);
  expect(why(run, "dev")).toBe("No Python file.");
  expect(why(run, "zoya")).toMatch(/not in the last run/);
  expect(why({ ...run, students: [not_tried] })).toMatch(/stopped before/);
  expect(why({ ...run, references: [null, null, null, null] })).toMatch(/No test has an expected answer/);
  expect(why(run, "asha", { ...tests, each: [0, 0, 0, 5] })).toMatch(/worth no points/);
  // An endless program was tried: the tests after it count as failed.
  const endless = { ...not_tried, cases: not_tried.cases.map((c, i) => (i ? c : { ...c, status: "timeout" as const, passed: false })) };
  expect(fromTests(tests, { ...run, students: [endless] }, "asha")).toMatchObject({ points: 0 });
});

test("a total is complete only when every part has a value; a typed number stays over a new run", () => {
  const good = results([true, true, true, true]);
  expect(totalOf(book({ asha: mark({ s: "p" }) }), good, "asha")).toEqual({ points: 11.5, complete: false });
  expect(totalOf(book({ asha: mark({ s: "p", n: 0 }) }), good, "asha")).toEqual({ points: 11.5, complete: true });
  const typed = given(tests, mark({ t: 4 }), good, "asha");
  expect(typed).toMatchObject({ points: 4, from: "typed", tests: { points: 10 } });
  expect(given(style, mark({ s: "gone" }), good, "asha").points).toBeNull(); // the level was deleted
  expect(totalOf({ parts: [], marks: {} }, good, "asha").complete).toBe(false);
});

test("parts can be taken over from another class, without its students' marks", () => {
  const copied = copyParts(book().parts, false);
  expect(copied.map((p) => p.name)).toEqual(["Tests", "Style", "Talk"]);
  expect(copied.some((p) => ["t", "s", "n"].includes(p.id))).toBe(false);
  expect(copyParts(book().parts, true).map((p) => p.name)).toEqual(["Style", "Talk"]); // essays can't be run
});

test("marks are saved for each student apart, go with the class, and count as a change since the backup", async () => {
  await putClass({ ...exampleClass(), backedUpAt: exampleClass().changedAt });
  await putParts("c1", book().parts);
  await Promise.all([changeMark("c1", "asha", { values: { n: 3 } }), changeMark("c1", "bilal", { comment: "good" })]);
  await changeMark("c1", "asha", { comment: "see line 3" });
  await changeMark("c1", "asha", { values: { s: "g", n: null } });
  expect(await getMarks("c1")).toMatchObject({ parts: book().parts, marks: { asha: { values: { s: "g" }, comment: "see line 3" }, bilal: { comment: "good" } } });
  expect(needsBackup((await listClasses())[0], true)).toBe(true);
  expect(localStorage).toHaveLength(0); // nothing is left waiting
  await deleteClass("c1");
  expect(await getMarks("c1")).toEqual({ parts: [], marks: {} });
});

test("what a tab couldn't save before it closed is there the next time", async () => {
  await putClass(exampleClass());
  await changeMark("c1", "asha", { values: { n: 2 }, comment: "old" });
  localStorage.setItem("codedna-mark c1 asha", JSON.stringify({ values: { n: 4 }, updatedAt: "2099-01-01T00:00:00.000Z" }));
  expect((await getMarks("c1")).marks.asha).toMatchObject({ values: { n: 4 }, comment: "old" });
  await vi.waitFor(() => expect(localStorage).toHaveLength(0));
});

test("other tabs hear of a change", async () => {
  await putClass(exampleClass());
  const heard = vi.fn();
  const stop = onMarks(heard);
  await changeMark("c1", "asha", { values: { n: 1 } });
  await vi.waitFor(() => expect(heard).toHaveBeenCalledWith(expect.objectContaining({ classId: "c1", student: "asha" })));
  stop();
});

test("a database from before marks is brought up to date with everything in it", async () => {
  const old = await openDB("older", 4, { upgrade(db) {
    for (const [name, keyPath] of [["classes", "id"], ["info", "id"], ["tests", "classId"], ["results", "classId"], ["templates", "id"]]) db.createObjectStore(name, { keyPath });
    db.createObjectStore("reviews", { keyPath: ["classId", "key"] });
  } });
  await old.put("templates", { id: "t1", name: "Lab", files: [], createdAt: "2026-01-01T00:00:00.000Z" });
  old.close();
  const now = await openStore("older");
  expect(await now.getAll("templates")).toHaveLength(1);
  expect([...now.objectStoreNames]).toEqual(expect.arrayContaining(["parts", "marks", "comments"]));
  now.close();
});

test("marks survive a backup file; an older file has none; a wrong one is refused", async () => {
  const full = book({ asha: mark({ t: 4, s: "g" }, "é 😀\nsecond line") });
  expect(fromFile(toFile(exampleClass(), {}, null, full)).marks).toEqual(full);
  expect(fromFile(toFile(exampleClass(), {}, null)).marks).toBeNull();
  for (const broken of [book({ zoya: mark({}) }), book({ asha: mark({ t: -4 }) }), { ...book(), parts: [tests, tests] }, { ...book(), parts: [{ ...tests, points: 1e9 }] }])
    expect(() => fromFile(toFile(exampleClass(), {}, null, broken))).toThrow(SaveFileError);
  await putClass(exampleClass());
  await putMarks("c1", full);
  expect(await getMarks("c1")).toEqual(full);
});
