import { useCallback, useEffect, useRef, useState } from "react";
import type { ClassResult } from "../engine/types";
import type { SavedTests, TestResults, TestSettings } from "../tester/types";
import { applyChange, changeReview, getClass, getReviews, getTests, isUnsaved, onReview, onTests, OtherTabError, putClass,
         putTestResults, putTestSettings, type Review, type ReviewChange, type SavedClass, saveAgain, TAB, type TestsChange,
         tellThisTab } from "./db";

export const SAMPLE = "sample";
/** Marks and tests on the sample class: kept while the page is open, never saved. */
let sampleReviews: Record<string, Review> = {};
let sampleTests: SavedTests | null = null;

async function load(id: string): Promise<[SavedClass | undefined, Record<string, Review>, SavedTests | null]> {
  if (id !== SAMPLE) return Promise.all([getClass(id), getReviews(id), getTests(id)]);
  const response = await fetch("/sample.json");
  if (!response.ok) throw new Error("The sample class could not be downloaded. Check your connection, then reload the page.");
  const { tests = null, ...saved } = await response.json();
  return [saved, sampleReviews, (sampleTests ??= tests)];
}

export type Reviews = Record<string, Review>;

/** Keep a finished run, for a saved class or the sample. */
export async function saveRun(id: string, results: TestResults): Promise<void> {
  if (id !== SAMPLE) return putTestResults(id, results);
  sampleTests = { settings: sampleTests?.settings ?? results.settings, results };
  tellThisTab({ classId: SAMPLE, from: TAB, results });
}

/**
 * One class with its review marks. `saved` is undefined while loading and null if it does
 * not exist. `error` is a message to show. `unsaved` means it is kept in this tab only.
 */
export function useClass(id: string) {
  const [saved, setSaved] = useState<SavedClass | null>();
  const [reviews, setReviews] = useState<Reviews>({});
  const [tests, setTests] = useState<SavedTests | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);

  useEffect(() => {
    let current = true;
    load(id).then(
      ([found, marks, ready]) => {
        if (!current) return;
        setReviews(marks);
        setTests(ready);
        setUnsaved(isUnsaved(id));
        setSaved(found ?? null);
      },
      (problem) => current && setError(id === SAMPLE || problem instanceof OtherTabError ? problem.message
        : "Saved classes can't be read. Private windows may block saving."),
    );
    return () => void (current = false);
  }, [id]);

  const guard = useCallback(async (work: Promise<void>) => {
    try {
      await work;
      setError(null);
    } catch (problem) {
      if (!isUnsaved(id)) setError(problem instanceof Error ? problem.message : "This could not be saved.");
    } finally {
      setUnsaved(isUnsaved(id));
    }
  }, [id]);

  useEffect(() => onReview(({ classId, key, review }) => { // from this tab or another
    if (classId === id) setReviews((all) => ({ ...all, [key]: review }));
  }), [id]);

  useEffect(() => onTests((change: TestsChange) => {
    // This tab's own typing is already shown; its finished runs are news.
    if (change.classId !== id || (change.from === TAB && change.results === undefined)) return;
    setTests((now) => {
      const settings = change.settings ?? now?.settings ?? change.results?.settings;
      if (!settings) return now;
      return { settings, results: change.results === undefined ? now?.results ?? null : change.results };
    });
  }), [id]);

  /** Typing saves on every key: one write at a time, and only the newest waits. */
  const writes = useRef<{ busy: boolean; next: TestSettings | null }>({ busy: false, next: null });
  const saveSettings = useCallback(async (settings: TestSettings) => {
    setTests((now) => ({ settings, results: now?.results ?? null }));
    if (id === SAMPLE) return void (sampleTests = { settings, results: sampleTests?.results ?? null });
    const queue = writes.current;
    queue.next = settings;
    if (queue.busy) return;
    queue.busy = true;
    try {
      while (queue.next) {
        const newest = queue.next;
        queue.next = null;
        await guard(putTestSettings(id, newest));
      }
    } finally {
      queue.busy = false;
    }
  }, [id, guard]);

  /** Keep a finished run. It may finish after the teacher left this page, so it doesn't use the page. */
  const saveResults = useCallback((results: TestResults) => saveRun(id, results), [id]);

  const saveReview = useCallback((key: string, change: ReviewChange) => {
    if (id !== SAMPLE) return guard(changeReview(id, key, change));
    const review = applyChange(sampleReviews[key], { ...change, updatedAt: new Date().toISOString() });
    sampleReviews = { ...sampleReviews, [key]: review };
    setReviews(sampleReviews);
    return Promise.resolve();
  }, [id, guard]);

  const saveResult = useCallback((result: ClassResult) => {
    if (!saved) return Promise.resolve();
    const now = new Date().toISOString();
    const next = { ...saved, result, comparedAt: now, changedAt: now };
    setSaved(next);
    return guard(putClass(next));
  }, [saved, guard]);

  const tryAgain = useCallback(() => guard(saveAgain(id)), [id, guard]);

  return { saved, reviews, error, unsaved, tryAgain, saveReview, tests, saveSettings, saveResults, saveResult };
}
