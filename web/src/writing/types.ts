export const ENGLISHES = { indian: "Indian", british: "British", american: "American", australian: "Australian", canadian: "Canadian" };
export type English = keyof typeof ENGLISHES;

/** Something the checker found. Positions are characters of the text, as JavaScript counts them. */
export type Issue = {
  from: number; to: number; problem: string;
  kind: string; message: string;
  /** What could stand there instead; an empty text takes the words out. */
  instead: string[];
  /** Most likely a name that the dictionary doesn't have. */
  name: boolean;
};

export type Asked = { id: number; text: string; english: English; words: string[] };
export type Answer = { loaded: number } | { id: number; issues: Issue[]; english: boolean } | { id: number; error: string };

export const CHECKER_BYTES = 20_317_998; // unpacked; about 8 MB travel
export const MAX_WORDS = 20_000;
