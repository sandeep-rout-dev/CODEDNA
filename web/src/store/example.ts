/** A small class for tests. */
import { type ClassResult, pairKey, type PairDetail, type Submission } from "../engine/types";
import type { Review, SavedClass } from "./db";

export const detail = (n = 1): PairDetail => ({
  summary: "High similarity (0.81) between ⟦A⟧ and ⟦B⟧. The evidence below is for a person to review; it is not a judgement.",
  reasons: [
    { code: "regions", text: `${n} matching region covers 71% of ⟦A⟧ and 64% of ⟦B⟧.`, a: [[1, 2]], b: [[2, 3]] },
    { code: "short", text: "At least one program is short (20 structural tokens).", a: [], b: [] },
  ],
  regions: [{ a: [[1, 2]], b: [[2, 3]], size: 12 }],
  filesA: [{ path: "a.py", first: 1, last: 3 }],
  filesB: [{ path: "b.py", first: 1, last: 4 }],
});

export const submissions: Submission[] = [
  { name: "asha", files: [{ path: "a.py", text: "x = 1\ny = 2\nprint(x)" }], submittedAt: "2026-03-01T09:00:00.000Z" },
  { name: "bilal", files: [{ path: "b.py", text: "# b\np = 1\nq = 2\nprint(p)" }], submittedAt: null },
  { name: "chitra", files: [{ path: "c.py", text: "print(3)\n" }], submittedAt: null },
  { name: "dev", files: [], submittedAt: null },
];

const steps = Array.from({ length: 14 }, (_, i) => (0.3 + 0.05 * i).toFixed(2));

export const result: ClassResult = {
  engineVersion: "0.2.0",
  analysed: ["asha", "bilal", "chitra"],
  failed: { dev: "No supported source files in this submission" },
  totalPairs: 3,
  compared: 3,
  method: "all pairs",
  pairs: [
    { a: "asha", b: "bilal", score: 0.81, standout: 0.52, percentile: 0.67, review: true },
    { a: "asha", b: "chitra", score: 0.35, standout: 0.02, percentile: 0.33, review: false },
    { a: "bilal", b: "chitra", score: 0.2, standout: -0.1, percentile: 0, review: false },
  ],
  groups: Object.fromEntries(steps.map((s) =>
    [s, Number(s) <= 0.35 ? [["asha", "bilal", "chitra"]] : Number(s) <= 0.8 ? [["asha", "bilal"]] : []])),
  details: { [pairKey("asha", "bilal")]: detail() },
};

export const exampleClass = (id = "c1"): SavedClass => ({
  id, title: "Lab 4: sorting", createdAt: "2026-03-02T08:00:00.000Z", submissions, starter: [],
  result, comparedAt: "2026-03-02T08:01:00.000Z", changedAt: "2026-03-02T08:00:00.000Z", backedUpAt: null,
});

export const review = (status: Review["status"], note = ""): Review => ({
  status, note, updatedAt: "2026-03-02T09:00:00.000Z",
});
