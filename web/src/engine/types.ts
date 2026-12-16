/** Plain data shared by the engine, the store and the pages. */

export type SourceFile = { path: string; text: string };

export type Submission = {
  name: string;
  files: SourceFile[];
  submittedAt: string | null;
  /** Why there is nothing to compare, if the files could not be read. */
  problem?: string;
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

export type PairDetail = {
  /** Names appear as ⟦A⟧ and ⟦B⟧ here and in the reasons; see names.ts. */
  summary: string;
  reasons: Reason[];
  /** The lines that match, as ranges; lines in between belong to neither side's match. */
  regions: { a: Lines[]; b: Lines[]; size: number }[];
  filesA: FileSpan[];
  filesB: FileSpan[];
};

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
};

export const pairKey = (a: string, b: string) => JSON.stringify([a, b]);
