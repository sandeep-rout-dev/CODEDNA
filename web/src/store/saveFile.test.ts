import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";
import { expect, test } from "vitest";
import { pairKey } from "../engine/types";
import { exampleClass, exampleTests, review, withEarlier } from "./example";
import { fromFile, SaveFileError, toFile } from "./saveFile";

const reviews = { [pairKey("asha", "bilal")]: review("followup", "ask about é 😀") };
const file = () => toFile(exampleClass(), reviews, exampleTests());
const edited = (change: (content: any) => void) => {
  const content = JSON.parse(strFromU8(gunzipSync(file())));
  change(content);
  return gzipSync(strToU8(JSON.stringify(content)));
};

test("a class and its reviews survive a round trip, under a new id", () => {
  const opened = fromFile(file());
  expect(opened.reviews).toEqual(reviews);
  expect(opened.tests).toEqual(exampleTests());
  expect(opened.class.id).not.toBe("c1");
  expect(opened.class).toEqual({ ...exampleClass(), id: opened.class.id, changedAt: expect.any(String),
                                 backedUpAt: opened.class.changedAt });
});

test("a class that was never compared can be opened", () => {
  expect(fromFile(toFile({ ...exampleClass(), result: null }, {}, null)).class.result).toBeNull();
});

test("a file without tests, as older versions made them, can be opened", () => {
  expect(fromFile(edited((c) => { delete c.tests; })).tests).toBeNull();
  expect(fromFile(toFile(exampleClass(), {}, { ...exampleTests(), results: null })).tests!.results).toBeNull();
});

test("the number of passed tests is counted again", () => {
  const opened = fromFile(edited((c) => { c.tests.results.students[0].passed = 99; }));
  expect(opened.tests!.results!.students[0].passed).toBe(0);
});

test("why a submission was skipped is kept", () => {
  const saved = exampleClass();
  saved.submissions = saved.submissions.map((s) => (s.name === "dev" ? { ...s, problem: "w.zip is damaged" } : s));
  expect(fromFile(toFile(saved, {}, null)).class.submissions[3].problem).toBe("w.zip is damaged");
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
  ["a test result with an unknown status", () => edited((c) => { c.tests.results.students[0].cases[0].status = "<b>"; })],
  ["a student with too few test results", () => edited((c) => { c.tests.results.students[0].cases.pop(); })],
  ["test results of an unknown student", () => edited((c) => { c.tests.results.students[0].name = "zoya"; })],
  ["two results for one student", () => edited((c) => { c.tests.results.students[1].name = "asha"; })],
  ["an answer that isn't text", () => edited((c) => { c.tests.results.students[0].cases[0].output = { a: 1 }; })],
  ["a shared mistake on a test that doesn't exist", () => edited((c) => { c.tests.results.shared[0].tests = [2]; })],
  ["a shared mistake of one student", () => edited((c) => { c.tests.results.shared[0].b = "asha"; })],
  ["a time limit of an hour", () => edited((c) => { c.tests.settings.seconds = 3600; })],
  ["a thousand tests", () => edited((c) => { c.tests.settings.tests = Array(1000).fill({ input: "", expected: null }); })],
  ["too few expected answers", () => edited((c) => { c.tests.results.references.pop(); })],
])("%s is refused", (_, make) => {
  expect(() => fromFile(make())).toThrow(SaveFileError);
});

test("a file that unpacks to too much is refused", () => {
  const bomb = gzipSync(new Uint8Array(3_000_000));
  expect(() => fromFile(bomb, 1_000_000)).toThrow(/too large/);
});

test("an output that was cut stays marked as cut, and nothing else can be marked", () => {
  const opened = fromFile(edited((c) => {
    c.tests.results.students[0].cases[0].cut = true;
    c.tests.results.students[0].cases[1].cut = "yes";
  }));
  expect(opened.tests!.results!.students[0].cases[0].cut).toBe(true);
  expect(opened.tests!.results!.students[0].cases[1]).not.toHaveProperty("cut");
});

test("the parts of a score are kept, and older files without them still open", () => {
  const key = '["asha","bilal"]';
  const opened = fromFile(edited((c) => { c.class.result.details[key].signals = { structure: null, tokens: 0.7, added: 0.1, extra: 1 }; }));
  expect(opened.class.result!.details[key].signals).toEqual({ structure: null, tokens: 0.7, added: 0.1 });
  expect(fromFile(edited(() => {})).class.result!.details[key]).not.toHaveProperty("signals");
});

test("matches with earlier classes are kept in the file, and checked like the rest", () => {
  const opened = fromFile(toFile(withEarlier(), {}, null));
  expect(opened.class.result!.earlier).toEqual(withEarlier().result!.earlier);
  expect(opened.class.earlier).toEqual(["old"]);
  const broken = withEarlier();
  broken.result!.earlier!.pairs[0].b = "zoya";
  expect(() => fromFile(toFile(broken, {}, null))).toThrow(SaveFileError);
});
