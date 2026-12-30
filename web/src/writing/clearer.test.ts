import { expect, test } from "vitest";
import { A_DAY, MAX_WORDS, readPassage, WRITER } from "../../api/index";
import { A_DAY as SHOWN_A_DAY, COMPANY_ASKED, MOST_WORDS, passageOf, placeOf, sentencesOf, tooLong } from "./clearer";

test("the window names the company and the limits that the server keeps to", () => {
  expect([COMPANY_ASKED, SHOWN_A_DAY, MOST_WORDS]).toEqual([WRITER.company, A_DAY, MAX_WORDS]);
});

test("sentences know their place, also across paragraphs", () => {
  const text = "  One is here. Two?\n\nThree has no end";
  const all = sentencesOf(text, 0, text.length);
  expect(all.map((s) => s.text)).toEqual(["One is here.", "Two?", "Three has no end"]);
  for (const s of all) expect(text.startsWith(s.text, s.from)).toBe(true);
});

test("what is marked is sent, and the whole text only if nothing is", () => {
  const text = "First one. Second one.";
  expect(passageOf(text, { from: 11, to: 22 })).toEqual([{ from: 11, text: "Second one." }]);
  expect(passageOf(text, { from: 5, to: 5 })).toHaveLength(2);
});

test("the page and the server agree on what is too long", () => {
  for (const text of ["word ".repeat(500), "word ".repeat(501), "a. ".repeat(3), `${"x".repeat(3990)} y`, `${"x".repeat(1999)}. ${"y".repeat(2100)}`]) {
    const s = sentencesOf(text, 0, text.length);
    const there = readPassage({ sentences: s.map((x) => x.text), english: "Indian" });
    expect(there === "too long" || there === null, text.slice(0, 20)).toBe(tooLong(s));
  }
});

test("a suggestion finds its sentence again, and never lands on another", () => {
  const s = { from: 4, old: "We was there.", better: "We were there." };
  expect(placeOf("Oh. We was there.", s)).toBe(4);
  expect(placeOf("Something new. We was there.", s)).toBe(15);
  expect(placeOf("We was there. And: We was there.", s)).toBeNull(); // which one?
  expect(placeOf("We were not there.", s)).toBeNull();
});
