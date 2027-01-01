import { describe, expect, test } from "vitest";
// @ts-expect-error plain JavaScript, which runs in the sealed area
import { bare, gap, needed, typesOf } from "./compiler.js";
// @ts-expect-error the same
import { verdict } from "./runner.js";

const GAPS = { packages: "javax.swing java.awt java.util.concurrent.locks", classes: "java.util.concurrent.Executors java.lang.Process java.util.HexFormat",
  members: { "java.lang.Thread": "getState stop", "java.util.List": "parallelStream", "java.lang.String": "describeConstable", "java.util.Scanner": "findInLine new" } };
const file = (code: string, name = "") => [{ bare: code, types: [], package: name }];
const found = (message: string, code = "") => gap(message, GAPS, file(code));

test("comments and quotes don't count as code, and lines stay", () => {
  expect(bare(`a // class X {\n"class \\" Y" /* class\nZ */ b '"' """\n class Q\n""" c`).split("\n").map((l: string) => l.trim())).toEqual(["a", "", "b", "", "c"]);
  expect(typesOf(bare(`class A { class In {} } /* class No {} */ public final class B {} record C(int x) {} enum D { X }`))).toEqual(["B", "A", "C", "D"]);
});

test("only files that the program needs are compiled", () => {
  const files = [["Main.java", "class Main { Node n; }"], ["Node.java", "class Node { Leaf l; }"], ["Leaf.java", "class Leaf {}"], ["old/Main.java", "class Main { broken"], ["Other.java", "class Other { Main m; }"], ["Copy.java", "class Node {}"]]
    .map(([path, text]) => ({ path, text }));
  expect(needed(files, "Main.java").map((f: { path: string }) => f.path)).toEqual(["Main.java", "Node.java", "Leaf.java"]);
});

describe("what the library lacks", () => {
  test.each([
    ["package javax.swing does not exist", "", "javax.swing"],
    ["package org.junit does not exist", "", "org.junit"],
    ["cannot find symbol\n  symbol:   class Executors\n  location: package java.util.concurrent", "import java.util.concurrent.Executors;", "java.util.concurrent.Executors"],
    ["cannot find symbol\n  symbol:   variable Executors\n  location: class Main", "import java.util.concurrent.*;", "java.util.concurrent.Executors"],
    ["cannot find symbol\n  symbol:   class Process\n  location: class Main", "", "java.lang.Process"],
    ["cannot find symbol\n  symbol:   class JFrame\n  location: class Main", "import javax.swing.*;", "javax.swing"],
    ["cannot find symbol\n  symbol:   method getState()\n  location: class java.lang.Thread", "", "java.lang.Thread.getState"],
    ["cannot find symbol\n  symbol:   method parallelStream()\n  location: variable l of type java.util.List<java.lang.Integer>", "", "java.util.List.parallelStream"],
    ["cannot find symbol\n  symbol:   method getState()\n  location: class Worker", "class Worker extends Thread {", "java.lang.Thread.getState"],
  ])("%s", (message, code, lack) => expect(found(message, code)).toBe(lack));

  test.each([
    ["cannot find symbol\n  symbol:   class Executors\n  location: class Main", "class Main {"], // the import was forgotten
    ["cannot find symbol\n  symbol:   method lenght()\n  location: class java.lang.String", ""],
    ["cannot find symbol\n  symbol:   variable x\n  location: class Main", ""],
    ["cannot find symbol\n  symbol:   method getState()\n  location: class Main", "class Main {"],
    ["package java.utl does not exist", "import java.utl.*;"],
    ["';' expected", ""],
    ["incompatible types: java.lang.String cannot be converted to int", ""],
  ])("but a mistake stays a mistake: %s", (message, code) => expect(found(message, code)).toBeNull());

  test("a package of the student's own that wasn't handed in", () => expect(gap("package shop.model does not exist", GAPS, file("", "shop"))).toBeNull());
});

describe("how a run ends", () => {
  const end = (said: string, more = {}) => verdict({ output: "", said, over: false, failed: null, exited: false, files: [{ text: "" }], ...more });
  test.each([
    ["\n\x04\n", {}, { status: "ok", detail: "" }],
    ["", { exited: true }, { status: "ok", detail: "" }],
    ["", {}, { status: "error", detail: "Every thread waits for another one, so the program would never end" }],
    ["log\n\x01java.lang.ArithmeticException: / by zero\n\n\x04\n", {}, { status: "error", detail: "ArithmeticException: / by zero" }],
    ["\n\x01java.lang.NullPointerException: \x02\n", {}, { status: "error", detail: "NullPointerException" }],
    ["\n\x01shop.Empty: none\n", {}, { status: "error", detail: "shop.Empty: none" }],
    ["\n\x05java.util.NoSuchElementException\n", {}, { status: "more_input", detail: "" }],
    ["\n\x03String.format with %t\n", { exited: true }, { status: "unsupported", detail: "String.format with %t" }],
    ["\n\x04\n", { output: "Error: \x02\n" }, { status: "unsupported", detail: "Java's own words for an error, which are different here" }],
    ["", { failed: new RangeError("Maximum call stack size exceeded") }, { status: "error", detail: "StackOverflowError: a recursion without an end?" }],
    ["", { failed: new Error("too much recursion"), files: [{ text: "catch (StackOverflowError e)" }] }, { status: "unsupported", detail: "a catch for StackOverflowError" }],
    ["", { over: true }, { status: "output_limit", detail: "" }],
  ])("%j %j", (said, more, want) => expect(end(said, more)).toEqual(want));
});
