/** Comparing this class with earlier ones. */
import type { ClassResult, EarlierClass, EarlierCopy, PairSummary, Submission } from "./types";

/** As many pairs as are compared in full; see MAX_FULL_PAIRS in batch.py. Above it, earlier classes can't be added. */
export const MAX_PAIRS = 50_000;

export const pairsWith = (now: number, earlier: number) => (now * (now - 1)) / 2 + now * earlier;

/** Every earlier submission under a name that nobody else has, such as "asha (Lab 4, 2025)". */
export function labelled(submissions: Submission[], classes: EarlierClass[]): (EarlierCopy & { group: number })[] {
  const taken = new Set(submissions.map((s) => s.name));
  return classes.flatMap((c, group) => c.submissions.filter((s) => !s.problem && s.files.length).map((s) => {
    const base = `${s.name} (${c.title})`;
    let name = base;
    for (let n = 2; taken.has(name); n++) name = `${base} ${n}`;
    taken.add(name);
    return { ...s, name, was: s.name, from: c.title, classId: c.id, group };
  }));
}

/** The class as the pair and report pages know it, but with its earlier matches for pairs. */
export function earlierView<C extends { submissions: Submission[]; result: ClassResult | null }>(saved: C): C {
  const { result } = saved;
  if (!result?.earlier) return { ...saved, result: null };
  const { pairs, details, copies } = result.earlier;
  return { ...saved, submissions: [...saved.submissions, ...copies], result: { ...result, pairs, details } };
}

/** Somebody's own work from an earlier year is the likeliest reason for a match. */
export const sameName = (pair: PairSummary, copy: EarlierCopy | undefined) =>
  copy !== undefined && pair.a.trim().toLowerCase() === copy.was.trim().toLowerCase();
