/** Saved classes, in this browser only. */
import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { ClassResult, EarlierClass, SourceFile, Submission } from "../engine/types";
import { type MarkBook, NO_MARKS, type Part, type StudentMark } from "../grading/marks";
import type { Kind } from "../intake/read";
import type { SavedTests, TestResults, TestSettings } from "../tester/types";

export type SavedClass = {
  id: string;
  title: string;
  createdAt: string;
  submissions: Submission[];
  starter: SourceFile[];
  result: ClassResult | null;
  comparedAt: string | null;
  changedAt: string;
  backedUpAt: string | null;
  /** Left out for programs, as in every class saved before essays could be compared. */
  kind?: Kind;
  /** Ids of earlier classes to compare with. One of them may have been deleted since. */
  earlier?: string[];
};

export type Review = {
  status: "none" | "looked" | "followup" | "clear";
  note: string;
  updatedAt: string;
};

/** What the list of classes needs, kept apart so that listing never loads student code. */
export type ClassInfo = Pick<SavedClass, "id" | "title" | "createdAt" | "changedAt" | "backedUpAt" | "kind"> & {
  count: number;
  /** Kept in this tab only, because the browser had no room. */
  unsaved?: true;
};

/** Starter code the teacher keeps for several classes. */
export type Template = { id: string; name: string; files: SourceFile[]; createdAt: string };

/** A comment that the teacher uses again and again, in any class. */
export type SavedComment = { id: string; text: string; createdAt: string };

interface Schema extends DBSchema {
  classes: { key: string; value: Pick<SavedClass, "id" | "submissions" | "starter" | "result" | "comparedAt" | "earlier"> };
  info: { key: string; value: ClassInfo };
  // One record per pair, so that two open tabs never overwrite each other's notes.
  reviews: { key: [string, string]; value: { classId: string; key: string; review: Review } };
  // Apart from the class, so that changing a test never writes the students' code again,
  // and apart from each other, so that typing a test never writes the results again.
  tests: { key: string; value: { classId: string; settings: TestSettings } };
  results: { key: string; value: { classId: string; results: TestResults } };
  templates: { key: string; value: Template };
  // The parts of a class's marks, and one record for each student, like the reviews.
  parts: { key: string; value: { classId: string; parts: Part[] } };
  marks: { key: [string, string]; value: { classId: string; student: string; mark: StudentMark } };
  comments: { key: string; value: SavedComment };
}

type Store = IDBPDatabase<Schema>;

export class StorageFullError extends Error {
  constructor(cause: unknown) {
    super("This browser has no room left to save. Use Save to file so that nothing is lost, " +
          "then delete classes you no longer need.", { cause });
  }
}

/** A tab that was opened before CodeDNA was updated keeps the database as it was. */
export class OtherTabError extends Error {
  constructor() {
    super("CodeDNA was updated. Close its other tabs, then reload this page.");
  }
}

export const openStore = (name = "codedna"): Promise<Store> =>
  new Promise((resolve, reject) => {
    let late = false;
    openDB<Schema>(name, 5, {
      async upgrade(db, from, _, tx) {
        if (from < 1) {
          db.createObjectStore("classes", { keyPath: "id" });
          db.createObjectStore("info", { keyPath: "id" });
          db.createObjectStore("reviews", { keyPath: ["classId", "key"] });
        }
        if (from < 2) db.createObjectStore("tests", { keyPath: "classId" });
        if (from < 4) db.createObjectStore("templates", { keyPath: "id" });
        if (from < 5) {
          db.createObjectStore("parts", { keyPath: "classId" });
          db.createObjectStore("marks", { keyPath: ["classId", "student"] });
          db.createObjectStore("comments", { keyPath: "id" });
        }
        if (from >= 3) return;
        const results = db.createObjectStore("results", { keyPath: "classId" });
        if (from === 2) { // version 2 kept the results with the tests
          const tests = tx.objectStore("tests");
          for (const old of (await tests.getAll()) as unknown as { classId: string; tests: SavedTests }[]) {
            await tests.put({ classId: old.classId, settings: old.tests.settings });
            if (old.tests.results) await results.put({ classId: old.classId, results: old.tests.results });
          }
        }
      },
      blocked() {
        late = true;
        reject(new OtherTabError());
      },
      blocking(_, __, event) {
        (event.target as IDBDatabase).close(); // a newer version, in another tab, needs the database
      },
    }).then((db) => (late ? db.close() : resolve(db)), reject);
  });

let shared: Promise<Store> | undefined;
const store = () => {
  if (!shared) {
    const opening = (shared = openStore());
    opening.catch(() => shared === opening && (shared = undefined)); // so that trying again can work
  }
  return shared;
};

const now = () => new Date().toISOString();
const reviewsOf = (id: string) => IDBKeyRange.bound([id], [id, []]);

type Unsaved = { saved: SavedClass; reviews: Record<string, Review>; tests: SavedTests | null; marks: MarkBook | null };
/** Classes that could not be saved. They work as usual until the tab is closed. */
const unsaved = new Map<string, Unsaved>();

export const isUnsaved = (id: string) => unsaved.has(id);
/** Whether closing the tab would lose a class that is in no file either. */
export const unsavedWork = () =>
  [...unsaved.values()].some(({ saved }) => !saved.backedUpAt || saved.changedAt > saved.backedUpAt);

/** Try to store a class that did not fit before. */
export const saveAgain = async (id: string) => putClass(unsaved.get(id)!.saved);

const infoOf = ({ submissions, starter: _s, result: _r, comparedAt: _c, earlier: _e, ...info }: SavedClass): ClassInfo =>
  ({ ...info, count: submissions.length });

async function saving(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    if ((error as DOMException).name === "QuotaExceededError") throw new StorageFullError(error);
    throw error;
  }
}

/**
 * What a tab changed: the mark, the note or both. `was` holds the note's earlier texts in that
 * tab, so that a note written in another tab meanwhile is noticed and kept.
 */
export type ReviewChange = { status?: Review["status"]; note?: string; was?: string[] };
type Dated = ReviewChange & { updatedAt: string };

const ALSO = "\n\nAlso written in another tab:\n";

/** The review after a change. Nobody's note is ever dropped. */
export function applyChange(current: Review | undefined, { status, note, was, updatedAt }: Dated): Review {
  const before = current?.note ?? "";
  let next = note ?? before;
  if (note !== undefined && was && before !== note && before !== "" && !was.includes(before)) {
    const kept = was.find((w) => w !== "" && before.startsWith(w)); // the other tab added to it
    next = note + (kept ? before.slice(kept.length) : ALSO + before);
  }
  return { status: status ?? current?.status ?? "none", note: next, updatedAt };
}

/**
 * Saving to the database takes a moment, and a closing tab doesn't wait for it. So each change
 * is first written here, which is immediate, and removed once it is saved. Anything left
 * behind is saved the next time the class is opened.
 */
const waiting = {
  name: (classId: string, key = "") => `codedna-unsaved ${classId} ${key}`,
  get(classId: string, key: string): Dated | null {
    return JSON.parse(localStorage.getItem(this.name(classId, key)) ?? "null");
  },
  add(classId: string, key: string, change: Dated) {
    try {
      const earlier = this.get(classId, key);
      const was = [...(earlier?.was ?? []), ...(earlier?.note !== undefined ? [earlier.note] : []), ...(change.was ?? [])];
      const all = { ...earlier, ...change, ...(change.was || earlier?.was ? { was } : {}) };
      localStorage.setItem(this.name(classId, key), JSON.stringify(all));
    } catch {
      // No room or not allowed: the normal save still runs.
    }
  },
  remove: (classId: string, key: string) => localStorage.removeItem(waiting.name(classId, key)),
  keys(classId: string) {
    const start = this.name(classId);
    return Object.keys(localStorage).filter((k) => k.startsWith(start)).map((k) => k.slice(start.length));
  },
};

type Saved = { classId: string; key: string; review: Review };
const CHANNEL = "codedna-reviews";

/** Hear about every review saved in this browser, in any tab. Returns a way to stop. */
export function onReview(heard: (saved: Saved) => void): () => void {
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = ({ data }) => heard(data);
  return () => channel.close();
}

function tellTabs(saved: Saved) {
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(saved);
  channel.close();
}

export async function listClasses(): Promise<ClassInfo[]> {
  const here = [...unsaved.values()].map(({ saved }): ClassInfo => ({ ...infoOf(saved), unsaved: true }));
  const stored = (await (await store()).getAll("info")).filter((c) => !unsaved.has(c.id));
  return [...here, ...stored].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getClass(id: string): Promise<SavedClass | undefined> {
  const here = unsaved.get(id);
  if (here) return here.saved;
  const tx = (await store()).transaction(["classes", "info"]);
  const [content, info] = await Promise.all([tx.objectStore("classes").get(id), tx.objectStore("info").get(id)]);
  if (!content || !info) return undefined;
  const { count: _, ...rest } = info;
  return { ...rest, ...content };
}

/**
 * The earlier classes this one is compared with. Of a class that was deleted since, only the
 * submissions that matched are left: they were kept with this class.
 */
export async function getEarlier(saved: SavedClass): Promise<EarlierClass[]> {
  return Promise.all((saved.earlier ?? []).map(async (id) => {
    const found = await getClass(id);
    if (found) return { id, title: found.title, submissions: found.submissions, starter: found.starter };
    const copies = saved.result?.earlier?.copies.filter((c) => c.classId === id) ?? [];
    return { id, title: copies[0]?.from ?? "A deleted class", starter: [],
             submissions: copies.map(({ was, files, submittedAt }) => ({ name: was, files, submittedAt })) };
  }));
}

/** Store a class. If that fails, the class and its reviews stay usable in this tab. */
export async function putClass(saved: SavedClass): Promise<void> {
  const { id } = saved;
  try {
    await storeClass(saved);
  } catch (error) {
    const here = unsaved.get(id);
    const reviews = here?.reviews ?? (await getReviews(id).catch(() => ({})));
    const tests = here ? here.tests : await getTests(id).catch(() => null);
    const marks = here ? here.marks : await getMarks(id).catch(() => null);
    unsaved.set(id, { saved, reviews, tests, marks });
    throw error;
  }
  const late = unsaved.get(id);
  unsaved.delete(id);
  for (const [key, review] of Object.entries(late?.reviews ?? {})) await putReview(id, key, review);
  if (late?.tests) await putTests(id, late.tests);
  if (late?.marks) await putMarks(id, late.marks);
}

async function storeClass(saved: SavedClass): Promise<void> {
  const { submissions, starter, result, comparedAt, earlier } = saved;
  const db = await store();
  await saving((async () => {
    const tx = db.transaction(["classes", "info"], "readwrite");
    tx.done.catch(() => {}); // reported by the awaits below
    try {
      await tx.objectStore("classes").put({ id: saved.id, submissions, starter, result, comparedAt, ...(earlier && { earlier }) });
      await tx.objectStore("info").put(infoOf(saved));
    } catch (error) {
      tx.abort();
      throw error;
    }
    await tx.done;
  })());
}

export async function deleteClass(id: string): Promise<void> {
  for (const key of waiting.keys(id)) waiting.remove(id, key);
  for (const student of waitingMarks.students(id)) waitingMarks.remove(id, student);
  unsaved.delete(id);
  const tx = (await store()).transaction(["classes", "info", "reviews", "tests", "results", "parts", "marks"], "readwrite");
  await Promise.all([tx.objectStore("tests").delete(id), tx.objectStore("results").delete(id),
                     tx.objectStore("classes").delete(id), tx.objectStore("info").delete(id),
                     tx.objectStore("reviews").delete(reviewsOf(id)), tx.objectStore("parts").delete(id),
                     tx.objectStore("marks").delete(reviewsOf(id)), tx.done]);
}

export async function getReviews(classId: string): Promise<Record<string, Review>> {
  const here = unsaved.get(classId);
  if (here) return here.reviews;
  const rows = await (await store()).getAll("reviews", reviewsOf(classId));
  const reviews = Object.fromEntries(rows.map((r) => [r.key, r.review]));
  for (const key of waiting.keys(classId)) {
    const change = waiting.get(classId, key)!;
    const late = reviews[key] && reviews[key].updatedAt > change.updatedAt;
    if (late && !change.was) {
      waiting.remove(classId, key);
      continue;
    }
    if (late) delete change.status; // a newer mark stands; a note is merged
    reviews[key] = applyChange(reviews[key], change);
    await save(classId, key, change).catch(() => {}); // shown anyway, and tried again next time
  }
  return reviews;
}

/** Change a pair's mark or note, keeping whatever another tab saved meanwhile. */
export async function changeReview(classId: string, key: string, change: ReviewChange, db?: Store): Promise<void> {
  const dated = { ...change, updatedAt: now() };
  if (changeHere(classId, key, dated)) return;
  waiting.add(classId, key, dated); // before anything that takes time
  await save(classId, key, dated, db);
}

/** Store a whole review as it is, such as one from a backup file. */
export async function putReview(classId: string, key: string, review: Review, db?: Store): Promise<void> {
  if (changeHere(classId, key, review)) return;
  waiting.add(classId, key, review);
  await save(classId, key, review, db);
}

function changeHere(classId: string, key: string, change: Dated): boolean {
  const here = unsaved.get(classId);
  if (!here) return false;
  const review = applyChange(here.reviews[key], change);
  here.reviews = { ...here.reviews, [key]: review };
  here.saved = { ...here.saved, changedAt: now() };
  tellTabs({ classId, key, review });
  return true;
}

async function save(classId: string, key: string, change: Dated, db?: Store): Promise<void> {
  const open = db ?? (await store());
  let review: Review | undefined;
  await saving((async () => {
    const tx = open.transaction(["info", "reviews"], "readwrite");
    tx.done.catch(() => {});
    try {
      const info = await tx.objectStore("info").get(classId);
      if (info) { // otherwise the class was deleted meanwhile
        const current = await tx.objectStore("reviews").get([classId, key]);
        review = applyChange(current?.review, change);
        await tx.objectStore("reviews").put({ classId, key, review });
        await tx.objectStore("info").put({ ...info, changedAt: now() });
      }
    } catch (error) {
      tx.abort();
      throw error;
    }
    await tx.done;
  })());
  const left = waiting.get(classId, key);
  if (left && left.updatedAt <= change.updatedAt) waiting.remove(classId, key);
  if (review) tellTabs({ classId, key, review });
}

// ---- tests ------------------------------------------------------------------------

export async function getTests(classId: string): Promise<SavedTests | null> {
  const here = unsaved.get(classId);
  if (here) return here.tests;
  const tx = (await store()).transaction(["tests", "results"]);
  const [tests, results] = await Promise.all([tx.objectStore("tests").get(classId), tx.objectStore("results").get(classId)]);
  return tests ? { settings: tests.settings, results: results?.results ?? null } : null;
}

/** What changed: the tests, the results, or both. A missing field is unchanged. */
export type TestsChange = { classId: string; from: string; settings?: TestSettings; results?: TestResults | null };

/** Store tests and results together, as a backup file brings them. */
export const putTests = (classId: string, tests: SavedTests) => changeTests({ classId, from: TAB, ...tests });
/** Store what the teacher typed, without writing the results again. */
export const putTestSettings = (classId: string, settings: TestSettings) => changeTests({ classId, from: TAB, settings });
/** Store a finished run, without writing the tests again. */
export const putTestResults = (classId: string, results: TestResults) => changeTests({ classId, from: TAB, results });

async function changeTests(change: TestsChange): Promise<void> {
  const { classId, settings, results } = change;
  const here = unsaved.get(classId);
  if (here) {
    const before = here.tests ?? { settings: settings!, results: null };
    here.tests = { settings: settings ?? before.settings, results: results === undefined ? before.results : results };
    here.saved = { ...here.saved, changedAt: now() };
  } else {
    const db = await store();
    const stores = [...(settings ? ["tests"] as const : []), ...(results !== undefined ? ["results"] as const : [])];
    await saving((async () => {
      const tx = db.transaction(["info", ...stores], "readwrite");
      tx.done.catch(() => {});
      try {
        const info = await tx.objectStore("info").get(classId);
        if (info) { // otherwise the class was deleted meanwhile
          if (settings) await tx.objectStore("tests").put({ classId, settings });
          if (results) await tx.objectStore("results").put({ classId, results });
          else if (results === null) await tx.objectStore("results").delete(classId);
          await tx.objectStore("info").put({ ...info, changedAt: now() });
        }
      } catch (error) {
        tx.abort();
        throw error;
      }
      await tx.done;
    })());
  }
  tellTests(change);
}

const TESTS_CHANNEL = "codedna-tests";
/** Names this tab, which has no use for news about its own typing. */
export const TAB = crypto.randomUUID();
const inThisTab = new Set<(change: TestsChange) => void>();

/** Other tabs hear every change; this tab hears its own finished runs. */
export function tellTests(change: TestsChange) {
  const channel = new BroadcastChannel(TESTS_CHANNEL);
  channel.postMessage(change);
  channel.close();
  if (change.results !== undefined) tellThisTab(change);
}

/** Only this tab hears it: for the sample class, which other tabs keep for themselves. */
export const tellThisTab = (change: TestsChange) => inThisTab.forEach((heard) => heard(change));

/** Hear about changes to a class's tests or results. Returns a way to stop. */
export function onTests(heard: (change: TestsChange) => void): () => void {
  const channel = new BroadcastChannel(TESTS_CHANNEL);
  channel.onmessage = ({ data }) => heard(data);
  inThisTab.add(heard);
  return () => {
    channel.close();
    inThisTab.delete(heard);
  };
}

// ---- marks -------------------------------------------------------------------------

/** What a tab changed in one student's mark. A value of null takes it away. */
export type MarkChange = { values?: Record<string, number | string | null>; comment?: string };
type DatedMark = MarkChange & { updatedAt: string };

export function applyMark(current: StudentMark | undefined, { values = {}, comment, updatedAt }: DatedMark): StudentMark {
  const all = { ...current?.values, ...values };
  return {
    values: Object.fromEntries(Object.entries(all).filter(([, v]) => v !== null)) as StudentMark["values"],
    comment: comment ?? current?.comment ?? "", updatedAt,
  };
}

/** As for reviews: written down at once, because a tab that closes doesn't wait for the database. */
const waitingMarks = {
  name: (classId: string, student = "") => `codedna-mark ${classId} ${student}`,
  get: (classId: string, student: string): DatedMark | null => JSON.parse(localStorage.getItem(waitingMarks.name(classId, student)) ?? "null"),
  add(classId: string, student: string, change: DatedMark) {
    try {
      const earlier = this.get(classId, student);
      localStorage.setItem(this.name(classId, student), JSON.stringify({ ...earlier, ...change, values: { ...earlier?.values, ...change.values } }));
    } catch {
      // No room or not allowed: the normal save still runs.
    }
  },
  remove: (classId: string, student: string) => localStorage.removeItem(waitingMarks.name(classId, student)),
  students: (classId: string) => Object.keys(localStorage).filter((k) => k.startsWith(waitingMarks.name(classId))).map((k) => k.slice(waitingMarks.name(classId).length)),
};

export async function getMarks(classId: string): Promise<MarkBook> {
  const here = unsaved.get(classId);
  if (here) return here.marks ?? NO_MARKS;
  const tx = (await store()).transaction(["parts", "marks"]);
  const [parts, rows] = await Promise.all([tx.objectStore("parts").get(classId), tx.objectStore("marks").getAll(reviewsOf(classId))]);
  const marks = Object.fromEntries(rows.map((r) => [r.student, r.mark]));
  for (const student of waitingMarks.students(classId)) { // left by a tab that was closed at once
    const change = waitingMarks.get(classId, student)!;
    if (marks[student] && marks[student].updatedAt > change.updatedAt) {
      waitingMarks.remove(classId, student);
      continue;
    }
    marks[student] = applyMark(marks[student], change);
    await saveMark(classId, student, change).catch(() => {}); // shown anyway, and tried again next time
  }
  return { parts: parts?.parts ?? [], marks };
}

export type MarksChange = { classId: string; parts: Part[] } | { classId: string; student: string; mark: StudentMark };
const MARKS_CHANNEL = "codedna-marks";
/** Hear about marks that were changed in another tab. Returns a way to stop. */
export function onMarks(heard: (change: MarksChange) => void): () => void {
  const channel = new BroadcastChannel(MARKS_CHANNEL);
  channel.onmessage = ({ data }) => heard(data);
  return () => channel.close();
}
function tellMarks(change: MarksChange) {
  const channel = new BroadcastChannel(MARKS_CHANNEL);
  channel.postMessage(change);
  channel.close();
}

/** Writes something of a class, together with the time of the change. Nothing is written for a class that is gone. */
async function withClass(classId: string, name: "parts" | "marks", work: (tx: any) => Promise<unknown>) {
  const db = await store();
  await saving((async () => {
    const tx = db.transaction(["info", name], "readwrite");
    tx.done.catch(() => {});
    try {
      const info = await tx.objectStore("info").get(classId);
      if (info) {
        await work(tx.objectStore(name));
        await tx.objectStore("info").put({ ...info, changedAt: now() });
      }
    } catch (error) {
      tx.abort();
      throw error;
    }
    await tx.done;
  })());
}

export async function putParts(classId: string, parts: Part[]): Promise<void> {
  const here = unsaved.get(classId);
  if (here) {
    here.marks = { ...(here.marks ?? NO_MARKS), parts };
    here.saved = { ...here.saved, changedAt: now() };
  } else await withClass(classId, "parts", (parts_) => parts_.put({ classId, parts }));
  tellMarks({ classId, parts });
}

/** Changes one student's mark, keeping what another tab changed in it meanwhile. */
export async function changeMark(classId: string, student: string, change: MarkChange): Promise<void> {
  const dated = { ...change, updatedAt: now() };
  const here = unsaved.get(classId);
  if (here) {
    const book = here.marks ?? NO_MARKS;
    const mark = applyMark(book.marks[student], dated);
    here.marks = { ...book, marks: { ...book.marks, [student]: mark } };
    here.saved = { ...here.saved, changedAt: now() };
    return tellMarks({ classId, student, mark });
  }
  waitingMarks.add(classId, student, dated);
  await saveMark(classId, student, dated);
}

async function saveMark(classId: string, student: string, change: DatedMark): Promise<void> {
  let mark: StudentMark | undefined;
  await withClass(classId, "marks", async (marks) => {
    mark = applyMark((await marks.get([classId, student]))?.mark, change);
    await marks.put({ classId, student, mark });
  });
  const left = waitingMarks.get(classId, student);
  if (left && left.updatedAt <= change.updatedAt) waitingMarks.remove(classId, student);
  if (mark) tellMarks({ classId, student, mark });
}

/** All marks at once, as a backup file brings them. */
export async function putMarks(classId: string, book: MarkBook): Promise<void> {
  const here = unsaved.get(classId);
  if (here) return void (here.marks = book);
  await putParts(classId, book.parts);
  await withClass(classId, "marks", (marks) => Promise.all(Object.entries(book.marks).map(([student, mark]) => marks.put({ classId, student, mark }))));
}

export const listComments = async (): Promise<SavedComment[]> =>
  (await (await store()).getAll("comments")).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
export const putComment = async (comment: SavedComment) => saving((await store()).put("comments", comment));
export const deleteComment = async (id: string) => (await store()).delete("comments", id);

// ---- templates --------------------------------------------------------------------

export async function listTemplates(): Promise<Template[]> {
  return (await (await store()).getAll("templates")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export const putTemplate = async (template: Template) => saving((await store()).put("templates", template));
export const deleteTemplate = async (id: string) => (await store()).delete("templates", id);

export async function markBackedUp(id: string): Promise<void> {
  const here = unsaved.get(id);
  if (here) return void (here.saved = { ...here.saved, backedUpAt: now() });
  const tx = (await store()).transaction("info", "readwrite");
  const info = await tx.store.get(id);
  if (info) await tx.store.put({ ...info, backedUpAt: now() });
  await tx.done;
}

export function needsBackup(info: Pick<ClassInfo, "changedAt" | "backedUpAt">, persisted: boolean) {
  return info.backedUpAt ? info.changedAt > info.backedUpAt : !persisted;
}

/** Ask the browser never to clear saved classes by itself. */
export async function askToPersist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
