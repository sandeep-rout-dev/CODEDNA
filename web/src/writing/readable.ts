/** Simple measures of a text: how long it is, and how easy to read. */
export type Measures = { words: number; sentences: number; minutes: number; level: string | null; long: number };

const LONG = 30; // words in one sentence
const PER_MINUTE = 220;

/** The parts of a word that are spoken: groups of vowels, without a silent e at the end. */
export const syllables = (word: string) =>
  Math.max(1, (word.toLowerCase().replace(/[^a-z]/g, "").replace(/(?:[^laeiouy]e|[^dt]ed|es)$/, "").match(/[aeiouy]{1,2}/g) ?? []).length);

/** Flesch's reading ease, from 1948, in words. It only fits English, and says little about a few lines. */
function levelOf(words: string[], sentences: number): string | null {
  if (words.length < 40) return null;
  const ease = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (words.reduce((n, w) => n + syllables(w), 0) / words.length);
  return ease >= 80 ? "Very easy" : ease >= 65 ? "Easy" : ease >= 50 ? "Fairly easy" : ease >= 30 ? "Hard" : "Very hard";
}

export function measure(text: string): Measures {
  const parts = text.split(/(?<=[.!?…]["'”’)]*)\s+(?=["'“‘(]*[\p{Lu}\p{N}])|\n+/u).map((s) => s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).filter((s) => s.length);
  const words = parts.flat();
  return {
    words: words.length, sentences: parts.length, minutes: Math.max(1, Math.round(words.length / PER_MINUTE)),
    level: levelOf(words, parts.length), long: parts.filter((s) => s.length > LONG).length,
  };
}
