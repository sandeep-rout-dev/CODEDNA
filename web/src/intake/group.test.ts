import { expect, test } from "vitest";
import { groupFiles, nameProblems } from "./group";

const group = (...paths: string[]) => groupFiles(paths.map((path) => ({ path, text: "x" })));
const shape = (...paths: string[]) =>
  Object.fromEntries(group(...paths).map((d) => [d.name, d.files.map((f) => f.path)]));

test("each folder is one submission, inside a folder that wraps everything", () => {
  expect(shape("lab4/asha/Main.java", "lab4/asha/Util.java", "lab4/bilal/a.py")).toEqual({
    asha: ["Main.java", "Util.java"], bilal: ["a.py"],
  });
});

test("loose files keep their extension, also next to folders", () => {
  expect(shape("asha.py", "bilal.java")).toEqual({ "asha.py": ["asha.py"], "bilal.java": ["bilal.java"] });
  expect(shape("asha/src/Main.java", "dev.py")).toEqual({ asha: ["src/Main.java"], "dev.py": ["dev.py"] });
});

test("languages are listed, other files are dropped, and problems are named", () => {
  const drafts = group("asha/a.py", "asha/b.java", "asha/readme.md", "esha/notes.pdf", "farid/Main.JAVA");
  expect(drafts.map(({ name, languages, problem, files }) => [name, languages, problem, files.length])).toEqual([
    ["asha", ["Python", "Java"], null, 2],
    ["esha", [], "No supported source files", 0],
    ["farid", ["Java"], null, 1],
  ]);
  const [bad] = groupFiles([{ path: "z/a.py", text: "", unreadable: true }, { path: "y/a.py", text: "x" }])
    .filter((d) => d.name === "z");
  expect(bad.problem).toBe("The files could not be read as text");
});

test("names are in natural order", () => {
  expect(group("s10/a.py", "s9/a.py", "s1/a.py").map((d) => d.name)).toEqual(["s1", "s9", "s10"]);
});

test("two files that end up with the same path are both kept", () => {
  expect(shape("asha/w/a.py", "asha/w/a.py", "dev/a.py").asha).toEqual(["w/a.py", "w/a (2).py"]);
});

test("duplicate names, ignoring case and outer spaces, are a problem for both rows", () => {
  const drafts = group("asha/a.py", "bilal/a.py", "dev/a.py");
  drafts[1].name = " ASHA ";
  drafts[2].name = "  ";
  expect(nameProblems(drafts)).toEqual({
    0: "Another submission has this name", 1: "Another submission has this name", 2: "Needs a name",
  });
});
