import { useCallback, useEffect, useState } from "react";
import type { ClassResult } from "../engine/types";
import { getClass, getReviews, putClass, putReview, type Review, type SavedClass } from "./db";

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
 * not exist. `error` is a message to show, such as a full disk.
 */
export function useClass(id: string) {
  const [saved, setSaved] = useState<SavedClass | null>();
  const [reviews, setReviews] = useState<Reviews>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    load(id).then(
      ([found, marks]) => {
        if (!current) return;
        setReviews(marks);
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
      setError(problem instanceof Error ? problem.message : "This could not be saved.");
    }
  }, []);

  const saveReview = useCallback((key: string, review: Omit<Review, "updatedAt">) => {
    const full = { ...review, updatedAt: new Date().toISOString() };
    setReviews((all) => ({ ...all, [key]: full }));
    if (id === SAMPLE) {
      sampleReviews = { ...sampleReviews, [key]: full };
      return Promise.resolve();
    }
    return guard(putReview(id, key, full));
  }, [id, guard]);

  const saveResult = useCallback((result: ClassResult) => {
    if (!saved) return Promise.resolve();
    const now = new Date().toISOString();
    const next = { ...saved, result, comparedAt: now, changedAt: now };
    setSaved(next);
    return guard(putClass(next));
  }, [saved, guard]);

  return { saved, reviews, error, saveReview, saveResult };
}
