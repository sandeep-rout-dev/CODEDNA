import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { groupFiles } from "../intake/group";
import { ownersOf } from "../intake/owners";
import { readUpload } from "../intake/read";
import { fillIn, isCanvas, match, moodleColumns, type MoodleColumns, readCanvas, readMoodle } from "./lms";
import { fill, readSheet, writeSheet } from "./sheet";

const MOODLE = '\uFEFFIdentifier,"Full name",Status,Grade,"Maximum grade","Grade can be changed","Last modified (submission)","Last modified (grade)","Feedback comments"\n' +
  '"Participant 101","Asha Das","Submitted for grading - ",,20.00,Yes,"Monday, 28 December 2026, 9:01 AM",-,\n' +
  '"Participant 102","Rohan ""Ro"" Das",No submission,12.00,20.00,Yes,-,"Tuesday, 29 December 2026, 9:01 AM","<p>Good, ""very""\ngood</p>"\n' +
  '"Participant 103","ଆଶା ଦାସ",Submitted,,20.00,No,-,-,\n';
const CANVAS = "Student,ID,SIS Login ID,Section,Lab 3 (88),Lab 4: sorting (99),Notes,Final Score\r\n" +
  "    Points Possible,,,,10,20,,(read only)\r\n" +
  '"Das, Asha",501,asha@x,CS1,9,,"likes, commas",45.5\r\n' +
  '"Das, Rohan",502,rohan@x,CS1,,7,,\r\n' +
  "\"Student, Test\",503,,CS1,,,,\r\n";

test.each([["Moodle's", MOODLE], ["Canvas's", CANVAS], ["semicolons", 'a;"b;c";\r\n;;\r\n'], ["no last line break", "a,b\nc,"], ["empty lines", "a,b\n\nc,d\n"], ["a lone quotation mark", 'a,"b\nc,d'], ["empty", ""], ["tabs", "a\tb\r1\t2"]])(
  "%s file is written back with every character in place", (_, text) => {
    expect(writeSheet(readSheet(text))).toBe(text);
  });

test("cells are read without their quotation marks, and only a changed cell is written anew", () => {
  const sheet = readSheet(MOODLE);
  expect(sheet.rows).toHaveLength(4);
  expect(sheet.rows[2].cells[1].value).toBe('Rohan "Ro" Das');
  expect(sheet.rows[2].cells[8].value).toBe('<p>Good, "very"\ngood</p>');
  const after = writeSheet(fill(sheet, [{ row: 1, column: 3, value: "7.5" }]));
  expect(after).toBe(MOODLE.replace('grading - ",,20', 'grading - ",7.5,20'));
  expect(writeSheet(fill(readSheet("a,b\n"), [{ row: 0, column: 1, value: 'x, "y"' }]))).toBe('a,"x, ""y"""\n');
});

const columns = moodleColumns(readSheet(MOODLE)) as MoodleColumns;
test("Moodle's worksheet: marks and comments go in, comments as HTML, and nothing else changes", () => {
  const sheet = readSheet(MOODLE);
  const layout = readMoodle(sheet, columns);
  expect(layout.rows.map((r) => [r.number, r.locked, r.has.mark])).toEqual([["101", false, ""], ["102", false, "12.00"], ["103", true, ""]]);
  expect(layout.marks).toEqual([{ column: 3, name: "Grade", most: 20 }]);
  const out = readSheet(writeSheet(fillIn(sheet, layout, 3, [{ row: layout.rows[0], points: 15.5, comment: "if a < b & c\nsecond, line" }, { row: layout.rows[1], points: 9, comment: "  " }])));
  expect(out.rows[1].cells[3].value).toBe("15.5");
  expect(out.rows[1].cells[8].value).toBe("if a &lt; b &amp; c<br>second, line");
  expect(out.rows[2].cells.map((c) => c.raw)).toEqual(sheet.rows[2].cells.map((c, i) => (i === 3 ? "9" : c.raw))); // an empty comment leaves Moodle's own
  expect(out.rows[3]).toEqual(sheet.rows[3]);
});

test("Moodle in another language has other headings: they are not guessed", () => {
  expect(moodleColumns(readSheet("Identificador,Nombre,Calificación\n"))).toEqual({ identifier: undefined, grade: undefined, comments: null });
});

test("Canvas's gradebook: only real assignments are offered, and only the chosen column is filled", () => {
  const sheet = readSheet(CANVAS);
  expect(isCanvas(sheet)).toBe(true);
  expect(isCanvas(readSheet(MOODLE))).toBe(false);
  const layout = readCanvas(sheet, 5);
  expect(layout.marks).toEqual([{ column: 4, name: "Lab 3", most: 10 }, { column: 5, name: "Lab 4: sorting", most: 20 }]);
  expect(layout.rows.map((r) => [r.name, r.has.mark])).toEqual([["Das, Asha", ""], ["Das, Rohan", "7"], ["Student, Test", ""]]);
  expect(writeSheet(fillIn(sheet, layout, 5, [{ row: layout.rows[0], points: 18, comment: "not for Canvas" }])))
    .toBe(CANVAS.replace('asha@x,CS1,9,,"likes', 'asha@x,CS1,9,18,"likes'));
});

test("students are found by number, then by exactly the same name, and never guessed", () => {
  const { rows } = readMoodle(readSheet(MOODLE), columns);
  const found = match([{ name: "whoever", ref: "moodle:102" }, { name: "asha  das" }, { name: "A. Das" }, { name: "x", ref: "canvas:103" }], { system: "moodle", rows });
  expect([...found].map(([name, row]) => [name, row?.number])).toEqual([["whoever", "102"], ["asha  das", "101"], ["A. Das", undefined], ["x", undefined]]);
  expect(match([{ name: "Asha Das" }], readCanvas(readSheet(CANVAS))).get("Asha Das")!.number).toBe("501"); // "Das, Asha"
});

test("two students of one name, or two rows, are left for the teacher; no row is given twice", () => {
  const row = (number: string, name: string) => ({ row: 1, number, name, locked: false, has: { mark: "", comment: "" } });
  const twins = { system: "moodle" as const, rows: [row("1", "Asha Das"), row("2", "Asha Das"), row("3", "Rohan")] };
  expect([...match([{ name: "Asha Das" }], twins).values()]).toEqual([null]);
  expect([...match([{ name: "Rohan" }, { name: "rohan" }], twins).values()]).toEqual([null, null]);
  const both = match([{ name: "Rohan" }, { name: "y", ref: "moodle:3" }], twins);
  expect(both.get("y")!.number).toBe("3");
  expect(both.get("Rohan")).toBeNull();
});

// ---- how both hand out submissions

const draft = async (paths: string[]) => groupFiles(await readUpload([new File([zipSync(Object.fromEntries(paths.map((p) => [p, strToU8("x = 1")]))) as BlobPart], "c.zip")]))
  .map((d) => [d.name, d.ref, d.files.map((f) => f.path)]);

test("a Canvas download: several files of one student are one submission", async () => {
  expect(await draft(["dasasha_501_9001_main.py", "dasasha_501_9002_util.py", "dasrohan_LATE_502_9003_main.py"])).toEqual([
    ["dasasha", "canvas:501", ["main.py", "util.py"]], ["dasrohan", "canvas:502", ["main.py"]]]);
});

test("a Moodle download, with folders or without", async () => {
  expect(await draft(["Asha Das_101_assignsubmission_file/src/main.py", "Asha Das_101_assignsubmission_onlinetext/a.py", "Asha Das_102_assignsubmission_file/b.py"])).toEqual([
    ["Asha Das (101)", "moodle:101", ["src/main.py", "a.py"]], ["Asha Das (102)", "moodle:102", ["b.py"]]]);
  expect(await draft(["Asha Das_101_assignsubmission_file_main.py", "Asha Das_101_assignsubmission_file_two.py", "Rohan_102_assignsubmission_file_main.py"])).toEqual([
    ["Asha Das", "moodle:101", ["main.py", "two.py"]], ["Rohan", "moodle:102", ["main.py"]]]);
});

test("a teacher's own names stay as they are", () => {
  expect(ownersOf(["lab_2026_1_main.py", "lab_2026_2_main.py"])).toBeNull(); // one number for all
  expect(ownersOf(["asha_2026_1_main.py", "bilal_2026_2_main.py"])).toBeNull(); // one number, two names
  expect(ownersOf(["asha_1_1_a.py", "bilal_2_1_a.py"])).toBeNull(); // the last numbers repeat
  expect(ownersOf(["asha.py", "dasrohan_502_9003_main.py"])).toBeNull();
  expect(ownersOf(["asha/main.py", "bilal/main.py"])).toBeNull();
  expect(ownersOf([])).toBeNull();
});
