/** Plain data shared by the engine, the store and the pages. */

export type SourceFile = { path: string; text: string };

export type Submission = {
  name: string;
  files: SourceFile[];
  submittedAt: string | null;
  /** Why there is nothing to compare, if the files could not be read. */
  problem?: string;
  /** The student's number in Moodle or Canvas, such as "moodle:12345", if the files came from there. */
  ref?: string;
};

/** 1-based, inclusive. */
export type Lines = [first: number, last: number];

export type PairSummary = {
  a: string;
  b: string;
  score: number;
  /** How far the score is above what these two usually score; null in a tiny class. */
  standout: number | null;
  /** Share of the class's pairs that score lower. */
  percentile: number;
  review: boolean;
};

export type Reason = { code: string; text: string; a: Lines[]; b: Lines[] };

/** The lines of the joined program that belong to one file. */
export type FileSpan = { path: string; first: number; last: number };

/** Characters of a submission's joined text: [first, one past the last]. */
export type Span = [from: number, to: number];

/** What matches. Essays also say which words, because a paragraph is one long line. */
export type Match = { a: Lines[]; b: Lines[]; size: number; charsA?: Span[]; charsB?: Span[] };

export type TextFacts = {
  /** The share of each text that is also in the other, without quotations. */
  shares: [a: number, b: number];
  /** Passages in quotation marks, which don't count. */
  quoted: Match[];
  words: [a: number, b: number];
};

export type PairDetail = {
  /** Names appear as ⟦A⟧ and ⟦B⟧ here and in the reasons; see names.ts. */
  summary: string;
  reasons: Reason[];
  /** The lines that match, as ranges; lines in between belong to neither side's match. */
  regions: Match[];
  filesA: FileSpan[];
  filesB: FileSpan[];
  /** Missing in classes compared before signals were kept. */
  signals?: Signals;
  /** Only for essays. */
  text?: TextFacts;
};

/**
 * The parts of a score. Token order is tiling and fingerprints together; structure is null for
 * programs too small for it; `added` is what shared comments and messages put on top.
 */
export type Signals = { structure: number | null; tokens: number; added: number };

export type ClassResult = {
  engineVersion: string;
  analysed: string[];
  failed: Record<string, string>;
  totalPairs: number;
  compared: number;
  method: "all pairs" | "fingerprint index";
  /** Most unusual first. */
  pairs: PairSummary[];
  /** Linked submissions for each slider value, "0.30" to "0.95". */
  groups: Record<string, string[][]>;
  /** Pairs explained in advance, by pairKey. */
  details: Record<string, PairDetail>;
  /** Only when the teacher chose earlier classes. It changes nothing above. */
  earlier?: EarlierResult;
};

/** An earlier submission that matched, kept with this class so that it outlives its own. */
export type EarlierCopy = Submission & {
  /** What it was called there; `name` is told apart from everyone in this class. */
  was: string;
  /** The title and id of the class it came from. */
  from: string;
  classId: string;
};

export type EarlierResult = {
  classes: { title: string; count: number }[];
  compared: number;
  /** All that were found; `pairs` holds at most the 200 most unusual. */
  found: number;
  /** `a` is in this class and `b` is the name of a copy. */
  pairs: PairSummary[];
  details: Record<string, PairDetail>;
  copies: EarlierCopy[];
};

/** A class from an earlier time, to compare this one with. */
export type EarlierClass = { id: string; title: string; submissions: Submission[]; starter: SourceFile[] };

/** Two programs compared on their own. A problem means that side can't be compared at all. */
export type PairComparison = {
  score: number | null;
  signals: Signals | null;
  detail: PairDetail | null;
  problems: { a?: string; b?: string };
  warnings: { a?: string; b?: string };
};

export const pairKey = (a: string, b: string) => JSON.stringify([a, b]);
