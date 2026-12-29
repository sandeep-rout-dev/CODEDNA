# Stronger Code Checking (step 1) Implementation Plan

**Goal:** Spreadsheet export, a command-line version, five more languages and comparing with earlier classes, without changing any present score.

**Architecture:** The Python engine stays the one source of truth. New languages are new syntax-tree names mapped onto the same neutral form. The website adds a CSV writer, loads a parser only when a file needs it, and runs earlier classes as extra pairs through the same engine steps.

**Tech Stack:** Python 3.11+ (tree-sitter), React 19, TypeScript, Pyodide, web-tree-sitter; pytest, Vitest, Playwright.

**Spec:** [ALL_IN_ONE.md](ALL_IN_ONE.md)

**Execution:** in one session, task by task, on the branch `all-in-one-step-1`. Nothing is pushed or published without a go-ahead.

## Global Constraints

- Scores between programs in C, C++, Java, JavaScript and Python stay exactly the same.
- Nothing leaves the browser. The security policy in `web/vercel.json` stays as it is.
- Banned verdict words (`explain.BANNED`) never appear in anything a teacher reads.
- A new language without a measurement says "New: accuracy not measured yet".
- Over 50,000 pairs in total, the page asks for fewer earlier classes; it never skips pairs silently.
- Saved classes and `.codedna` files made before this change still open.
- The parsers for the new languages are not downloaded until a file needs them.

## Review Focus

1. A student's name such as `=HYPERLINK(...)`, or one with commas, quotes or line breaks: the CSV opens as plain text in the right columns (Task 1).
2. A folder with one unreadable file, or none that can be compared: the command line names it and still compares the rest (Task 2).
3. A `.ts` file with JSX-like casts (`<string>x`) or a `.tsx` file: each uses its own parser and reads without errors (Task 3).
4. A PHP file with HTML around the code, or without `<?php`: code is read, HTML adds nothing (Task 4).
5. The same student name in this class and an earlier one: both stay apart, and the match says it may be their own work (Task 5).

---

### Task 0: Keep today's scores

- [ ] Script in the scratchpad: score every pair of the engine's sample programs (`tests/samples.py`, `tests/programs.py`) and the website's sample class; save as JSON with full precision.
- [ ] Compare again after Tasks 3, 4 and 5. Expected: no difference at all.

### Task 1: Spreadsheet export

**Files:** Create `web/src/store/csv.ts`, `web/src/store/csv.test.ts`. Modify `web/src/components/ClassActions.tsx`, `web/src/pages/Results.tsx`.

**Produces:** `toCsv(result: ClassResult, reviews: Record<string, Review>, withNotes: boolean): string`; `cell(value: string | number | null): string`.

- [ ] Tests: the first line is the sentence on evidence; the header is `Submission A,Submission B,Score,Stands out by,Listed for review,Your mark`, plus `Note` when asked; one line per pair in the engine's order; `=1+1`, `+1`, `-1`, `@x` and a leading tab get a `'` in front, also when they follow spaces; a real negative "stands out" number stays a number; commas, quotes and line breaks are quoted; notes are absent unless asked.
- [ ] Implement with CRLF line ends and a UTF-8 mark at the start, so that Excel shows every name correctly.
- [ ] Add the button "Export to spreadsheet", which opens a small choice with the box "Include my notes", off at first. It is also there for the sample class.

### Task 2: Command line

**Files:** Create `engine/codedna/cli.py`, `engine/codedna/__main__.py`, `engine/tests/test_cli.py`. Modify `engine/pyproject.toml` (`[project.scripts] codedna = "codedna.cli:main"`), `README.md`.

**Produces:** `main(argv: list[str] | None = None) -> int`; 0 when it compared, 2 when it could not.

- [ ] Tests: `compare a.py b.java` prints the same score as `web.compare_pair`; `class DIR` takes each folder and loose source file as one submission; `--starter`, `--csv`, `--json`; an unreadable file is named on stderr and the rest compared; a missing path gives a plain message and 2; CSV cells are made safe as in Task 1; output holds no banned word.
- [ ] Implement with `argparse` only.

### Task 3: TypeScript and C#

**Files:** Modify `engine/codedna/{parsing,native_parser,browser_parser,lowering,pipeline,explain}.py`, `engine/pyproject.toml`, `web/scripts/prepare-assets.mjs`, `web/package.json`, `web/src/engine/worker.ts`, `web/src/intake/languages.ts`, `web/src/ui/{detect,CodeEditor,LanguageMenu}`. Tests beside each.

**Produces:** languages `typescript`, `tsx`, `csharp`; endings `ts`, `mts`, `cts`, `tsx`, `cs`.

- [ ] Tests: the shared small programs, written in each language, against their Python versions and against unrelated ones, held to the same limits as Java; types, interfaces and attributes add nothing; `foreach`, `Console.WriteLine`, `for…of` match their relatives.
- [ ] Browser: a worker loads a parser on first use; a test sees no request for it when only old languages are used.
- [ ] Measure C# on XLCoST once, after the mapping is finished. No change is made because of the result.

### Task 4: Go, PHP and Kotlin

As Task 3, for `go`, `php` and `kotlin` (`.go`, `.php`, `.kt`, `.kts`). PHP is measured on XLCoST. Go and Kotlin carry the label. For Kotlin, first prove that one grammar version exists for both Python and the browser; if none does, stop and tell the user.

### Task 5: Earlier classes

**Files:** Modify `engine/codedna/{batch,web}.py`, `web/src/engine/{types,analyse,worker}.ts`, `web/src/store/{db,saveFile}.ts`, `web/src/tools/Found.tsx`, `web/src/pages/{Results,Pair,Report}.tsx`, `web/src/store/csv.ts`. Create `web/src/components/EarlierTable.tsx`.

**Produces:** `ClassResult.earlier?: { pairs: EarlierPair[]; copies: EarlierCopy[] }`.

- [ ] Tests: the main list, ranking and groups are equal with and without earlier classes; two earlier submissions are never paired; a shared name stays apart and is marked; over the limit gives the message; deleting the earlier class leaves the report working; an old `.codedna` file opens.

### Task 6: Full check

- [ ] Unit tests, ruff, type check, browser tests in five browsers, three themes and a narrow window.
- [ ] Docs, licences, sitemap text, the front page's languages, Benchmarks page, decision log.
- [ ] Ask for approval to publish.
