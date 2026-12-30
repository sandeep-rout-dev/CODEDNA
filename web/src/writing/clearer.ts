/** Asking an AI for clearer wording: what is sent, and where its sentences belong in the text. */
import { ask } from "../account/account";
import type { English } from "./types";

/** The same as WRITER, A_DAY and MAX_WORDS in api/index.ts; a test compares them. */
export const COMPANY_ASKED = "OpenAI";
export const A_DAY = 20;
export const MOST_WORDS = 500;
export const MOST_LETTERS = 4_000;
export const MOST_SENTENCES = 80;

export type Sentence = { from: number; text: string };
export type Suggestion = { from: number; old: string; better: string };

/** The sentences between two places, without the spaces around them. */
export function sentencesOf(text: string, from: number, to: number): Sentence[] {
  const part = text.slice(from, to);
  const pieces = "Segmenter" in Intl
    ? [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(part)].map((s) => ({ at: s.index, text: s.segment }))
    : [...part.matchAll(/[^.!?\n]+[.!?]*\s*/g)].map((m) => ({ at: m.index, text: m[0] }));
  return pieces.flatMap((p) => {
    const words = p.text.trim();
    return words ? [{ from: from + p.at + p.text.indexOf(words), text: words }] : [];
  });
}

export const wordsIn = (sentences: Sentence[]) => sentences.reduce((n, s) => n + s.text.split(/\s+/).length, 0);
export const tooLong = (sentences: Sentence[]) =>
  wordsIn(sentences) > MOST_WORDS || sentences.length > MOST_SENTENCES || sentences.map((s) => s.text).join(" ").length > MOST_LETTERS;

/** What is marked, or the whole text if nothing is. */
export function passageOf(text: string, { from, to }: { from: number; to: number }): Sentence[] {
  const marked = text.slice(from, to).trim() !== "";
  return marked ? sentencesOf(text, from, to) : sentencesOf(text, 0, text.length);
}

const MANNER = {
  patience: 40_000,
  otherwise: "No suggestions came back. Your text is as it was. You can try again.",
  says: {
    "no more today": `You have used today's ${A_DAY} suggestions. There are new ones tomorrow. The spelling and grammar check still works.`,
    "no more this month": "There are no more suggestions this month. The spelling and grammar check still works.",
    "too long": `This passage is too long: ${MOST_WORDS} words at most.`,
    "signed out": "You are logged out. Log in again to get suggestions.",
  },
};

/** Sends the passage. Returns only the sentences that would change. */
export async function askForWording(passage: Sentence[], english: English): Promise<{ suggestions: Suggestion[]; left: number }> {
  const { sentences, left } = await ask<{ sentences: string[]; left: number }>("POST", "wording",
    { sentences: passage.map((s) => s.text), english: english[0].toUpperCase() + english.slice(1) }, MANNER);
  const same = (s: string) => s.replace(/\s+/g, " ");
  return { left, suggestions: passage.flatMap((s, i) => (same(s.text) === same(sentences[i]) ? [] : [{ from: s.from, old: s.text, better: sentences[i] }])) };
}

/** Where a sentence is now: at its place, or the only other place that has it. Null if it was changed since. */
export function placeOf(text: string, { from, old }: Suggestion): number | null {
  if (text.startsWith(old, from)) return from;
  const at = text.indexOf(old);
  return at >= 0 && text.indexOf(old, at + 1) < 0 ? at : null;
}
