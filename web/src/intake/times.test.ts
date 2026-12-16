import { expect, test } from "vitest";
import { readTimes } from "./times";

const names = ["asha", "Bilal Khan", "dev, jr"];
const local = (y: number, m: number, d: number, h: number, min: number, s = 0) =>
  new Date(y, m, d, h, min, s).toISOString();

test("times with or without a header, quotes, and other separators", () => {
  const want = { asha: local(2026, 2, 1, 9, 5), "dev, jr": local(2026, 2, 1, 10, 0, 30) };
  const rows = 'asha,2026-03-01 09:05\r\n"dev, jr",2026-03-01 10:00:30\r\n';
  expect(readTimes(`name,time\r\n${rows}`, names)).toEqual({ times: want, problems: [] });
  expect(readTimes(rows, names)).toEqual({ times: want, problems: [] });
  expect(readTimes("﻿asha;2026-03-01 09:05\n\n", names).times).toEqual({ asha: want.asha });
  expect(readTimes("asha\t2026-03-01T09:05:00Z", names).times).toEqual({ asha: "2026-03-01T09:05:00.000Z" });
});

test("names match whatever their case", () => {
  expect(Object.keys(readTimes("bilal khan,2026-03-01 09:05", names).times)).toEqual(["Bilal Khan"]);
});

test("unclear dates, impossible dates and unknown names are reported", () => {
  const { times, problems } = readTimes(
    "name,time\nasha,03/04/2026 10:00\nBilal Khan,2026-02-31 10:00\nzoya,2026-03-01 09:00\nasha", names);
  expect(times).toEqual({});
  expect(problems).toEqual([
    'Line 2: "03/04/2026 10:00" is not clear. Write times like 2026-04-03 10:00.',
    'Line 3: "2026-02-31 10:00" is not clear. Write times like 2026-04-03 10:00.',
    'Line 4: no submission is named "zoya".',
    'Line 5: "" is not clear. Write times like 2026-04-03 10:00.',
  ]);
});

test("an impossible month or time zone is reported, never thrown", () => {
  const { times, problems } = readTimes("asha,2026-00-10 10:00\nBilal Khan,2026-03-01 10:00+9999", names);
  expect(times).toEqual({});
  expect(problems).toHaveLength(2);
  expect(readTimes("asha,2026-03-01 10:00+0530", names).times.asha).toBe("2026-03-01T04:30:00.000Z");
});

test("a name that JavaScript gives a meaning to is only a name", () => {
  const { times } = readTimes("asha,2026-03-01T09:05:00Z\n__proto__,2026-03-01T09:05:00Z", ["asha", "constructor", "__proto__"]);
  expect(times.constructor).toBeUndefined();
  expect(Object.keys(times)).toEqual(["asha", "__proto__"]);
});
