export type ClassTest = { input: string; expected: string | null }; // for functions, input is a call

export const MAX_TESTS = 100;
export const MAX_SECONDS = 30;

export type TestSettings = {
  kind: "program" | "function";
  tests: ClassTest[];
  tolerance: number | null;
  numbersOnly: boolean;
  seconds: number;
  main: Record<string, string>; // student -> the file the teacher picked
};

export type CaseStatus =
  | "ok" | "error" | "more_input" | "timeout" | "output_limit" | "memory"
  | "missing_module" | "missing_function" | "not_tried"
  | "not_compiled"
  | "unsupported"; // it needs something that this place doesn't have: neither right nor wrong

/** What one test did, straight from the sealed area after checking. `line` is in the student's file. */
export type RawCase = { status: CaseStatus; output: string; detail: string; path: string | null; line: number | null };
export type RawRun = { name: string; main: string; cases: RawCase[] };
export type JudgedCase = RawCase & { passed: boolean | null; message: string; cut?: true }; // cut: shortened to save room
export type Reference = { text: string; from: "teacher" | "majority" };
export type SharedMistake = { a: string; b: string; tests: number[]; text: string }; // tests are 0-based

export type TestResults = {
  ranAt: string;
  complete: boolean;
  settings: TestSettings; // the settings that were used
  references: (Reference | null)[]; // one per test
  students: { name: string; cases: JudgedCase[]; passed: number }[];
  notRun: Record<string, string>;
  shared: SharedMistake[]; // most surprising first
};

export type SavedTests = { settings: TestSettings; results: TestResults | null };

/** The same tests, compared field by field: saved files may list them in another order. */
export function sameSettings(a: TestSettings, b: TestSettings) {
  const main = (s: TestSettings) => JSON.stringify(Object.entries(s.main).sort());
  return a.kind === b.kind && a.tolerance === b.tolerance && a.numbersOnly === b.numbersOnly && a.seconds === b.seconds
    && main(a) === main(b) && a.tests.length === b.tests.length
    && a.tests.every((t, i) => t.input === b.tests[i].input && t.expected === b.tests[i].expected);
}
