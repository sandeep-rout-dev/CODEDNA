/** A small class for tests. */
import { type ClassResult, type EarlierResult, pairKey, type PairDetail, type Submission } from "../engine/types";
import type { JudgedCase, SavedTests, TestSettings } from "../tester/types";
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

export const settings: TestSettings = {
  kind: "program", tests: [{ input: "5\n", expected: "10" }, { input: "0\n", expected: null }],
  tolerance: 0.01, numbersOnly: false, seconds: 5, main: {},
};
const gave = (output: string, passed: boolean | null): JudgedCase =>
  ({ status: "ok", output, detail: "", path: null, line: null, passed, message: "" });

export const exampleTests = (): SavedTests => ({
  settings,
  results: {
    ranAt: "2026-03-02T10:00:00.000Z", complete: true, settings,
    references: [{ text: "10", from: "teacher" }, null],
    students: [
      { name: "asha", cases: [gave("11\n", false), gave("0\n", null)], passed: 0 },
      { name: "bilal", cases: [gave("11\n", false), { ...gave("", null), status: "error", detail: "ValueError: x", path: "b.py", line: 2, message: "ValueError: x (line 2)" }], passed: 0 },
      { name: "chitra", cases: [gave("10\n", true), gave("0\n", null)], passed: 1 },
    ],
    notRun: { dev: "No Python file" },
    shared: [{ a: "asha", b: "bilal", tests: [0], text: 'Both gave the same wrong answer on 1 of 2 tests. Test 1: "11", which 2 of 9 programs gave. Wrong is judged against your answers. One misunderstanding can lead to the same mistake.' }],
  },
});

/** What comparing the example with an earlier class found. */
export const earlier = (): EarlierResult => ({
  classes: [{ title: "Lab 4, 2025", count: 2 }], compared: 6, found: 2,
  pairs: [
    { a: "asha", b: "Asha (Lab 4, 2025)", score: 0.9, standout: 0.6, percentile: 0.99, review: true },
    { a: "bilal", b: "omar (Lab 4, 2025)", score: 0.7, standout: 0.4, percentile: 0.9, review: true },
  ],
  details: { [pairKey("asha", "Asha (Lab 4, 2025)")]: detail(), [pairKey("bilal", "omar (Lab 4, 2025)")]: detail() },
  copies: ["Asha", "omar"].map((was) => ({
    name: `${was} (Lab 4, 2025)`, was, from: "Lab 4, 2025", classId: "old", submittedAt: null, files: [{ path: "b.py", text: "# b\np = 1\nq = 2\nprint(p)" }],
  })),
});
export const withEarlier = (): SavedClass => ({ ...exampleClass(), earlier: ["old"], result: { ...result, earlier: earlier() } });

/** Two essays with a passage and a quotation in common. */
export const essayClass = (): SavedClass => ({
  ...exampleClass("e1"), title: "Rivers", kind: "text",
  submissions: [
    { name: "asha", submittedAt: null, files: [{ path: "a.docx", text: "My start.\nThe river runs to the sea." }] },
    { name: "bilal", submittedAt: null, files: [{ path: "b.pdf", text: "The river runs, \"slowly\"." }] },
  ],
  result: {
    ...result, analysed: ["asha", "bilal"], failed: {}, totalPairs: 1, compared: 1, groups: Object.fromEntries(steps.map((s) => [s, []])),
    pairs: [{ a: "asha", b: "bilal", score: 0.6, standout: null, percentile: 0, review: true }],
    details: { [pairKey("asha", "bilal")]: {
      summary: "Moderate similarity (0.60) between ⟦A⟧ and ⟦B⟧.", reasons: [{ code: "passages", text: "1 passage makes up 40% of ⟦A⟧.", a: [[2, 2]], b: [[1, 1]] }],
      regions: [{ a: [[2, 2]], b: [[1, 1]], size: 3, charsA: [[10, 24]], charsB: [[0, 14]] }],
      filesA: [{ path: "a.docx", first: 1, last: 2 }], filesB: [{ path: "b.pdf", first: 1, last: 1 }], signals: { structure: null, tokens: 0.6, added: 0 },
      text: { shares: [0.4, 0.6], words: [8, 4], quoted: [{ a: [[2, 2]], b: [[1, 1]], size: 1, charsA: [[25, 27]], charsB: [[17, 23]] }] },
    } },
  },
});
