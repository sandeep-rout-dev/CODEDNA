import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { expect, test } from "vitest";
import { pairKey } from "../engine/types";
import { exampleClass, review } from "./example";
import { fromFile, SaveFileError, toFile } from "./saveFile";

const reviews = { [pairKey("asha", "bilal")]: review("followup", "ask about é 😀") };
const file = () => toFile(exampleClass(), reviews);
const edited = (change: (content: any) => void) => {
  const content = JSON.parse(strFromU8(gunzipSync(file())));
  change(content);
  return gzipSync(strToU8(JSON.stringify(content)));
};

test("a class and its reviews survive a round trip, under a new id", () => {
  const opened = fromFile(file());
  expect(opened.reviews).toEqual(reviews);
  expect(opened.class.id).not.toBe("c1");
  expect(opened.class).toEqual({ ...exampleClass(), id: opened.class.id, changedAt: expect.any(String),
                                 backedUpAt: opened.class.changedAt });
});

test("a class that was never compared can be opened", () => {
  expect(fromFile(toFile({ ...exampleClass(), result: null }, {})).class.result).toBeNull();
});

test("why a submission was skipped is kept", () => {
  const saved = exampleClass();
  saved.submissions = saved.submissions.map((s) => (s.name === "dev" ? { ...s, problem: "w.zip is damaged" } : s));
  expect(fromFile(toFile(saved, {})).class.submissions[3].problem).toBe("w.zip is damaged");
});

test("unknown fields are dropped", () => {
  const opened = fromFile(edited((c) => { c.extra = 1; c.class.extra = 1; c.class.submissions[0].extra = 1; }));
  expect(JSON.stringify(opened)).not.toContain("extra");
});

test("a file from a newer version says so", () => {
  expect(() => fromFile(edited((c) => { c.version = 2; }))).toThrow(/newer version/);
});

test.each<[string, () => Uint8Array]>([
  ["not gzip", () => strToU8("hello")],
  ["empty", () => new Uint8Array()],
  ["cut off", () => file().slice(0, 200)],
  ["another kind of file", () => gzipSync(strToU8('{"a":1}'))],
  ["no submissions", () => edited((c) => { delete c.class.submissions; })],
  ["text of the wrong type", () => edited((c) => { c.class.submissions[0].files[0].text = { toString: 1 }; })],
  ["a pair with an unknown student", () => edited((c) => { c.class.result.pairs[0].a = "zoya"; })],
  ["a score that is not a number", () => edited((c) => { c.class.result.pairs[0].score = "0.8"; })],
  ["a bad line range", () => edited((c) => { Object.values<any>(c.class.result.details)[0].regions[0].a = [[1]]; })],
  ["missing groups", () => edited((c) => { delete c.class.result.groups["0.50"]; })],
  ["a review with an unknown status", () => edited((c) => { Object.values<any>(c.reviews)[0].status = "guilty"; })],
  ["two submissions with one name", () => edited((c) => { c.class.submissions[1].name = "asha"; })],
])("%s is refused", (_, make) => {
  expect(() => fromFile(make())).toThrow(SaveFileError);
});

test("a file that unpacks to too much is refused", () => {
  const bomb = gzipSync(new Uint8Array(3_000_000));
  expect(() => fromFile(bomb, 1_000_000)).toThrow(/too large/);
});
