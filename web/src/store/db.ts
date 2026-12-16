/** Saved classes, in this browser only. */
import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { ClassResult, SourceFile, Submission } from "../engine/types";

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
};

export type Review = {
  status: "none" | "looked" | "followup" | "clear";
  note: string;
  updatedAt: string;
};

/** What the list of classes needs, kept apart so that listing never loads student code. */
export type ClassInfo = Pick<SavedClass, "id" | "title" | "createdAt" | "changedAt" | "backedUpAt"> & {
  count: number;
};

interface Schema extends DBSchema {
  classes: { key: string; value: Pick<SavedClass, "id" | "submissions" | "starter" | "result" | "comparedAt"> };
  info: { key: string; value: ClassInfo };
  // One record per pair, so that two open tabs never overwrite each other's notes.
  reviews: { key: [string, string]; value: { classId: string; key: string; review: Review } };
}

type Store = IDBPDatabase<Schema>;

export class StorageFullError extends Error {
  constructor(cause: unknown) {
    super("This browser has no room left to save. Use Save to file so that nothing is lost, " +
          "then delete classes you no longer need.", { cause });
  }
}

export const openStore = (): Promise<Store> =>
  openDB<Schema>("codedna", 1, {
    upgrade(db) {
      db.createObjectStore("classes", { keyPath: "id" });
      db.createObjectStore("info", { keyPath: "id" });
      db.createObjectStore("reviews", { keyPath: ["classId", "key"] });
    },
  });

let shared: Promise<Store> | undefined;
const store = () => (shared ??= openStore());

const now = () => new Date().toISOString();
const reviewsOf = (id: string) => IDBKeyRange.bound([id], [id, []]);

async function saving(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    if ((error as DOMException).name === "QuotaExceededError") throw new StorageFullError(error);
    throw error;
  }
}

/**
 * Saving to the database takes a moment, and a closing tab doesn't wait for it. So each review
 * is first written here, which is immediate, and removed once it is saved. Anything left
 * behind is saved the next time the class is opened.
 */
const waiting = {
  name: (classId: string, key = "") => `codedna-unsaved ${classId} ${key}`,
  add(classId: string, key: string, review: Review) {
    try {
      localStorage.setItem(this.name(classId, key), JSON.stringify(review));
    } catch {
      // No room or not allowed: the normal save still runs.
    }
  },
  remove: (classId: string, key: string) => localStorage.removeItem(waiting.name(classId, key)),
  all(classId: string): [key: string, review: Review][] {
    const start = this.name(classId);
    return Object.keys(localStorage).filter((k) => k.startsWith(start))
      .map((k) => [k.slice(start.length), JSON.parse(localStorage.getItem(k)!)]);
  },
};

export async function listClasses(): Promise<ClassInfo[]> {
  const all = await (await store()).getAll("info");
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getClass(id: string): Promise<SavedClass | undefined> {
  const tx = (await store()).transaction(["classes", "info"]);
  const [content, info] = await Promise.all([tx.objectStore("classes").get(id), tx.objectStore("info").get(id)]);
  if (!content || !info) return undefined;
  const { count: _, ...rest } = info;
  return { ...rest, ...content };
}

export async function putClass(saved: SavedClass): Promise<void> {
  const { submissions, starter, result, comparedAt, ...info } = saved;
  const db = await store();
  await saving((async () => {
    const tx = db.transaction(["classes", "info"], "readwrite");
    tx.done.catch(() => {}); // reported by the awaits below
    try {
      await tx.objectStore("classes").put({ id: saved.id, submissions, starter, result, comparedAt });
      await tx.objectStore("info").put({ ...info, count: submissions.length });
    } catch (error) {
      tx.abort();
      throw error;
    }
    await tx.done;
  })());
}

export async function deleteClass(id: string): Promise<void> {
  for (const [key] of waiting.all(id)) waiting.remove(id, key);
  const tx = (await store()).transaction(["classes", "info", "reviews"], "readwrite");
  await Promise.all([tx.objectStore("classes").delete(id), tx.objectStore("info").delete(id),
                     tx.objectStore("reviews").delete(reviewsOf(id)), tx.done]);
}

export async function getReviews(classId: string): Promise<Record<string, Review>> {
  const rows = await (await store()).getAll("reviews", reviewsOf(classId));
  const reviews = Object.fromEntries(rows.map((r) => [r.key, r.review]));
  for (const [key, review] of waiting.all(classId)) {
    if (reviews[key] && reviews[key].updatedAt >= review.updatedAt) waiting.remove(classId, key);
    else {
      reviews[key] = review;
      await putReview(classId, key, review).catch(() => {}); // shown anyway, and tried again next time
    }
  }
  return reviews;
}

export async function putReview(classId: string, key: string, review: Review, db?: Store): Promise<void> {
  waiting.add(classId, key, review); // before anything that takes time
  const open = db ?? (await store());
  await saving((async () => {
    const tx = open.transaction(["info", "reviews"], "readwrite");
    tx.done.catch(() => {});
    try {
      await tx.objectStore("reviews").put({ classId, key, review });
      const info = await tx.objectStore("info").get(classId);
      if (info) await tx.objectStore("info").put({ ...info, changedAt: now() });
    } catch (error) {
      tx.abort();
      throw error;
    }
    await tx.done;
  })());
  const left = waiting.all(classId).find(([k]) => k === key);
  if (left && left[1].updatedAt <= review.updatedAt) waiting.remove(classId, key);
}

export async function markBackedUp(id: string): Promise<void> {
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
