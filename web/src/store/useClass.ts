import { useCallback, useEffect, useState } from "react";
import type { ClassResult } from "../engine/types";
import { applyChange, changeReview, getClass, getReviews, isUnsaved, onReview, putClass, type Review, type ReviewChange, type SavedClass, saveAgain } from "./db";

export const SAMPLE = "sample";
/** Marks on the sample class: kept while the page is open, never saved. */
let sampleReviews: Record<string, Review> = {};

async function load(id: string): Promise<[SavedClass | undefined, Record<string, Review>]> {
  if (id !== SAMPLE) return Promise.all([getClass(id), getReviews(id)]);
  const response = await fetch("/sample.json");
  if (!response.ok) throw new Error("The sample class could not be downloaded. Check your connection, then reload the page.");
  return [await response.json(), sampleReviews];
}

export type Reviews = Record<string, Review>;

/**
 * One class with its review marks. `saved` is undefined while loading and null if it does
 * not exist. `error` is a message to show. `unsaved` means it is kept in this tab only.
 */
export function useClass(id: string) {
  const [saved, setSaved] = useState<SavedClass | null>();
  const [reviews, setReviews] = useState<Reviews>({});
  const [error, setError] = useState<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);

  useEffect(() => {
    let current = true;
    load(id).then(
      ([found, marks]) => {
        if (!current) return;
        setReviews(marks);
        setUnsaved(isUnsaved(id));
        setSaved(found ?? null);
      },
      (problem) => current && setError(id === SAMPLE ? problem.message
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

  return { saved, reviews, error, unsaved, tryAgain, saveReview, saveResult };
}
