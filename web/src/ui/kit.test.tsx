import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { CodeEditor } from "./CodeEditor";
import { detectLanguage, LANGUAGES } from "./detect";
import { LanguageMenu } from "./LanguageMenu";
import { Legend, Parts } from "./Legend";
import { ScoreRings } from "./ScoreRings";
import { editor, markedLines } from "./testing";
import { ToolPage } from "./ToolPage";
import { enter, PAGE, WORLDS } from "./world";

const user = userEvent.setup();
function reduced(on: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce") ? on : false, media: query, addEventListener() {}, removeEventListener() {},
  }));
}
beforeEach(() => reduced(false));

test("a tool page has its title, a short line, and the two panels named", () => {
  render(<ToolPage title="Similarity Check" subtitle="Two programs." left={<p>in</p>} right={<p>out</p>} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Similarity Check");
  expect(screen.getByText("Two programs.")).toBeVisible();
  expect(within(screen.getByRole("region", { name: "Input" })).getByText("in")).toBeVisible();
  expect(within(screen.getByRole("region", { name: "Result" })).getByText("out")).toBeVisible();
});

test("the rings name every value, and say when behaviour was not tested", () => {
  const { rerender } = render(<ScoreRings score={0.82} structure={0.86} tokens={0.79} behaviour={null} />);
  expect(screen.getByRole("img")).toHaveAccessibleName(
    "Similarity 0.82. Structure 0.86, token order 0.79, behaviour not tested.");
  expect(screen.getByText("0.82")).toBeVisible();
  rerender(<ScoreRings score={0.5} structure={null} tokens={0.5} behaviour={{ same: 5, total: 5 }} />);
  expect(screen.getByRole("img")).toHaveAccessibleName(
    "Similarity 0.50. Structure too small to measure, token order 0.50, behaviour the same on 5 of 5 inputs.");
});

test("with reduced motion the rings start at their final values", () => {
  reduced(true);
  const { container } = render(<ScoreRings score={0.82} structure={1} tokens={0.5} behaviour={null} />);
  const [outer, middle] = [...container.querySelectorAll("circle[data-signal]")];
  expect(outer.getAttribute("data-signal")).toBe("structure");
  expect(Number(outer.getAttribute("stroke-dashoffset"))).toBeCloseTo(0);
  expect(Number(middle.getAttribute("stroke-dashoffset"))).toBeCloseTo(Number(middle.getAttribute("stroke-dasharray")) / 2);
});

test("the legend lists each signal with its value", () => {
  render(<Legend items={[{ signal: "structure", label: "Structure", value: "0.86" },
                         { signal: "tokens", label: "Token order", value: "0.79" }]} />);
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Structure0.86", "Token order0.79"]);
});

test("the editor shows code, marks matched lines, and each match can be picked by keyboard", async () => {
  const picked = vi.fn();
  render(
    <CodeEditor label="Program A" language="python" value={"a = 1\nb = 2\nc = 3\nprint(a)\n"} readOnly
                marks={[{ id: 1, lines: [[2, 3]], tint: 0 }]} onPick={picked} />);
  expect(editor("Program A")).toHaveTextContent("a = 1");
  expect(markedLines("Program A", 0)).toHaveLength(2);
  const button = screen.getByRole("button", { name: "Match 1, lines 2 to 3" });
  button.focus();
  await user.keyboard("{Enter}");
  expect(picked).toHaveBeenCalledWith(1);
});

test("the language menu offers every language, and says which are not measured yet", async () => {
  const chose = vi.fn();
  render(<LanguageMenu label="Language of program A" value="python" onChange={chose} />);
  expect(LANGUAGES.map((l) => l.label)).toEqual(["C", "C++", "Java", "JavaScript", "Python", "C#", "PHP", "TypeScript", "TypeScript (TSX)", "Go", "Kotlin"]);
  const group = screen.getByRole("group", { name: "New: accuracy not measured yet" });
  expect(within(group).getAllByRole("option").map((o) => o.textContent)).toEqual(["TypeScript", "TypeScript (TSX)", "Go", "Kotlin"]);
  await user.selectOptions(screen.getByLabelText("Language of program A"), "Java");
  expect(chose).toHaveBeenCalledWith("java");
});

test.each([
  ["python", "def mean(xs):\n    return sum(xs) / len(xs)\n\nprint(mean([1, 2]))\n"],
  ["java", "public class Main {\n  public static void main(String[] args) {\n    System.out.println(1);\n  }\n}\n"],
  ["c", "#include <stdio.h>\nint main(void) {\n  printf(\"%d\\n\", 1);\n  return 0;\n}\n"],
  ["cpp", "#include <iostream>\nint main() {\n  std::cout << 1 << std::endl;\n}\n"],
  ["javascript", "const xs = [1, 2];\nconsole.log(xs.map((x) => x * 2));\n"],
  ["typescript", "const xs: number[] = [1, 2];\nconsole.log(xs.map((x) => x * 2));\n"],
  ["typescript", "interface P { x: number }\nfunction f(p: P): number { return p.x; }\n"],
  ["tsx", "const Page = ({ n }: { n: number }) => <p>{n}</p>;\nexport default Page;\n"],
  ["csharp", "using System;\npublic class P {\n  public static void Main(string[] args) {\n    Console.WriteLine(1);\n  }\n}\n"],
  ["go", "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tx := 1\n\tfmt.Println(x)\n}\n"],
  ["php", "<?php\n$x = 1;\necho $x;\n"],
  ["php", "$total = 0;\nforeach ($xs as $x) { $total += $x; }\n"],
  ["kotlin", "fun main() {\n    val x = readln().toInt()\n    println(x)\n}\n"],
])("clear %s is recognised", (language, text) => {
  expect(detectLanguage(text)).toBe(language);
});

test("a snippet that could be several languages is not guessed", () => {
  expect(detectLanguage("x = 1\ny = x + 2")).toBeNull();
  expect(detectLanguage("")).toBeNull();
});

test("a file of blank lines is looked at in no time", () => {
  const started = performance.now();
  expect(detectLanguage("\n".repeat(200_000))).toBeNull();
  expect(performance.now() - started).toBeLessThan(500);
});

test("the legend says what shared comments and messages added", () => {
  const { rerender } = render(<Parts signals={{ structure: 0, tokens: 0.07, added: 0.23 }} />);
  expect(screen.getByText("Shared comments or messages added 0.23 to the score.")).toBeVisible();
  rerender(<Parts signals={{ structure: 0, tokens: 0.07, added: 0 }} />);
  expect(screen.queryByText(/Shared comments/)).toBeNull();
});

test("a phone's own bar takes the colour of the page, and the colours kept for it are those of the stylesheet", () => {
  const css = readFileSync("src/styles/tokens.css", "utf8");
  for (const [tint, colour] of Object.entries(WORLDS)) expect(css).toContain(`[data-world="${tint}"] { --w: ${colour};`);
  expect(css).toContain(`--page: ${PAGE.dark};`);
  expect(css).toContain(`--page: ${PAGE.glow};`);
  const bar = document.head.appendChild(Object.assign(document.createElement("meta"), { name: "theme-color" }));
  const root = document.documentElement;
  root.dataset.theme = "light";
  enter("green");
  expect(bar.content).toBe(WORLDS.green);
  root.dataset.theme = "glow";
  enter("coral");
  expect(bar.content).toBe(PAGE.glow);
  bar.remove();
  root.dataset.theme = "light";
});
