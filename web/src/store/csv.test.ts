import { expect, test } from "vitest";
import { pairKey } from "../engine/types";
import { cell, toCsv } from "./csv";
import { exampleClass, review, withEarlier } from "./example";

const result = () => structuredClone(exampleClass().result!);
const lines = (csv: string) => csv.replace(/^\uFEFF/, "").split("\r\n");

test("the file starts by saying what a score is, then names its columns", () => {
  const [first, header] = lines(toCsv(result(), {}, false));
  expect(first).toMatch(/evidence for a person to review/);
  expect(header).toBe("Submission A,Submission B,Score,Stands out by,Listed for review,Your mark");
});

test("it opens with the mark that makes Excel read every name correctly", () => {
  expect(toCsv(result(), {}, false).startsWith("\uFEFF")).toBe(true);
});

test("every pair is there, in the engine's order", () => {
  const found = result();
  const rows = lines(toCsv(found, {}, false)).slice(2).filter(Boolean);
  expect(rows).toHaveLength(found.pairs.length);
  found.pairs.forEach((p, i) => expect(rows[i].startsWith(`${p.a},${p.b},${p.score.toFixed(4)},`)).toBe(true));
});

test("marks are written in words, and notes only when asked for", () => {
  const { a, b } = result().pairs[0];
  const reviews = { [pairKey(a, b)]: review("followup", 'ask about "line 3", please') };
  const without = toCsv(result(), reviews, false);
  expect(lines(without)[2]).toMatch(/,Follow up$/);
  expect(without).not.toContain("line 3");
  const withNotes = lines(toCsv(result(), reviews, true));
  expect(withNotes[1]).toMatch(/,Your mark,Note$/);
  expect(withNotes[2]).toMatch(/,Follow up,"ask about ""line 3"", please"$/);
});

test("a pair without a usual score has an empty cell", () => {
  const found = result();
  found.pairs[0].standout = null;
  expect(lines(toCsv(found, {}, false))[2].split(",")[3]).toBe("");
});

test.each(["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx", "  =1+1", "＝1+1"])("%j is kept from being run as a formula", (name) => {
  expect(cell(name).replace(/^"/, "").startsWith("'")).toBe(true);
});

test("numbers stay numbers, also below zero", () => {
  expect(cell(-0.25)).toBe("-0.2500");
  expect(cell(null)).toBe("");
});

test("commas, quotes and line breaks stay inside their cell", () => {
  expect(cell('Rout, "S"')).toBe('"Rout, ""S"""');
  expect(cell("a\nb")).toBe('"a\nb"');
  expect(cell("asha é 😀")).toBe("asha é 😀");
});

test("matches with an earlier class follow, under their own names and with the class they came from", () => {
  const rows = lines(toCsv(withEarlier().result!, {}, true));
  expect(rows[1]).toBe("Submission A,Submission B,Score,Stands out by,Listed for review,Your mark,Earlier class,Note");
  expect(rows[2]).toBe("asha,bilal,0.8100,0.5200,Yes,Not looked at,,");
  expect(rows.slice(5, 7)).toEqual(['asha,Asha,0.9000,0.6000,Yes,Not looked at,"Lab 4, 2025",', 'bilal,omar,0.7000,0.4000,Yes,Not looked at,"Lab 4, 2025",']);
});
