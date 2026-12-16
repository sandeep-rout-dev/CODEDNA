# CodeDNA Website Implementation Plan

**Goal:** A website where a teacher compares a class's code entirely inside their browser, reviews the pairs that stand out, and prints a report.

**Architecture:** The existing Python engine runs inside a pool of browser workers (Pyodide), with syntax trees supplied by web-tree-sitter. A React page reads files, shows results and saves classes in IndexedDB. All scoring, ranking, grouping and wording of reasons stays in Python; the page receives plain JSON.

**Tech Stack:** Python engine; TypeScript, React, Vite; Pyodide, web-tree-sitter; `fflate` (zip and gzip), `idb` (storage), `d3-force` (graph); pytest, Vitest, Testing Library, Playwright, axe.

**Spec:** [WEBSITE.md](WEBSITE.md). Read both.

## Global Constraints

- Student code and names never leave the browser. No analytics, outside fonts or third-party scripts.
- Submitted code is parsed, never run, and shown as text, never as HTML.
- Exact versions: `pyodide` 314.0.8, `web-tree-sitter` 0.27.3, `tree-sitter-c` 0.24.1, `-cpp` 0.23.4, `-java` 0.23.5, `-javascript` 0.25.0, `-python` 0.25.0.
- The words in `explain.BANNED` never appear on a page, except inside an element marked `data-claims` that explains what the tool does not claim.
- Never show an estimated source, or the sentence that no-effect code is "more typical of edited versions".
- Never unpickle anything that came from a saved or opened file.
- Limits: zips up to 200 MB unpacked and 20,000 files; warn above 316 submissions; at most 8 workers.
- The 368 existing engine tests keep passing.
- Commit messages follow the existing `feat:` / `fix:` / `test:` / `docs:` style, with Sandeep Rout as the only author.

## Review Focus

Likely real-world failures the spec only implies. Each has a test in the task named.

1. Zips made on macOS or by a learning platform (`__MACOSX`, `.DS_Store`, non-English names, backslash paths): group correctly (Task 5).
2. Source files not saved as UTF-8, or with Windows line endings: readable, with correct line numbers (Task 5).
3. Two students with the same name, or a rename that creates a duplicate: blocked before comparing, never merged (Tasks 5 and 7).
4. The same class open in two tabs: a note saved in one tab is not overwritten by the other (Task 6).
5. Comparing a class again after an engine update: marks and notes stay with their pairs (Task 6).

## Files

| File | Responsibility |
|---|---|
| `engine/codedna/native_parser.py` | Native tree-sitter parsing, moved out of `parsing.py` |
| `engine/codedna/browser_parser.py` | Rebuilds a syntax tree from flat arrays supplied by JavaScript |
| `engine/codedna/batch.py` | `analyse_batch`, now made of reusable steps |
| `engine/codedna/web.py` | The only functions the website calls; JSON in and out |
| `web/scripts/prepare-assets.mjs` | Copies Pyodide and parsers, and zips the engine, into `web/public/vendor/` (not committed) |
| `web/scripts/build_sample.py` | Runs the normal engine on `web/sample/` to make `web/public/sample.json` |
| `web/src/engine/{types,worker,pool,analyse}.ts` | Everything that talks to Python |
| `web/src/intake/{read,group,times}.ts` | Files to submissions |
| `web/src/store/{db,saveFile}.ts` | Saved classes and `.codedna` files |
| `web/src/pages/*.tsx`, `web/src/components/*.tsx` | The six pages |
| `web/vercel.json` | Security headers; also read by the test server, so tests use the real policy |

## Shared types (`web/src/engine/types.ts`, created in Task 3)

```ts
export type SourceFile = { path: string; text: string };
export type Submission = { name: string; files: SourceFile[]; submittedAt: string | null };
export type Lines = [first: number, last: number];           // 1-based, inclusive
export type PairSummary = { a: string; b: string; score: number; standout: number | null;
                            percentile: number; review: boolean };
export type Reason = { code: string; text: string; a: Lines[]; b: Lines[] };
export type FileSpan = { path: string; first: number; last: number };
export type PairDetail = { summary: string; reasons: Reason[];
  regions: { a: Lines; b: Lines; size: number }[]; filesA: FileSpan[]; filesB: FileSpan[] };
export type ClassResult = { engineVersion: string; analysed: string[];
  failed: Record<string, string>; totalPairs: number; compared: number;
  method: "all pairs" | "fingerprint index"; pairs: PairSummary[];
  groups: Record<string, string[][]>;                        // "0.30" to "0.95", step 0.05
  details: Record<string, PairDetail> };                     // review pairs, by pairKey
export const pairKey = (a: string, b: string) => JSON.stringify([a, b]);
```

In `summary` and reason text, the students' names are the placeholders `⟦A⟧` and `⟦B⟧`. The page fills them in, which lets a report hide a name without calling the engine.

---

### Task 1: The engine can use browser-supplied syntax trees

**Files:** Create `engine/codedna/native_parser.py`, `engine/codedna/browser_parser.py`, `engine/tests/test_browser_parser.py`. Modify `engine/codedna/parsing.py`.

**Interfaces**
- Produces: `native_parser.parse_tree(data: bytes, language: str)`, `browser_parser.parse_tree(data, language)`, and `browser_parser.build_tree(names: list[str], rows: list[int], data: bytes, has_error: bool) -> Tree`.
- `rows` has 10 integers per node in pre-order: type index, start, end, start row, start column, end row, end column, field index or -1, named (0 or 1), depth. Offsets are UTF-16 units, as JavaScript counts them.
- `browser_parser.parse_tree` calls `js.parseFlat(language, source)`, which returns `{names, data: Int32Array, error}`.

- [ ] **Step 1: Write the failing tests.** Include a test helper `flatten_native(source, language) -> (names, rows, error)` that walks a native tree with a cursor and converts byte offsets to UTF-16 units.

```python
@pytest.mark.parametrize("language", ["c", "cpp", "java", "javascript", "python"])
def test_rebuilt_tree_gives_the_same_dna(language, monkeypatch):
    source = SAMPLES[language]   # about 30 lines with functions, loops, branches, strings
    expected = normalise(source, language)
    monkeypatch.setattr(parsing, "parse_tree", rebuilt_parse_tree)
    actual = normalise(source, language)
    assert [t.kind for t in actual.tokens] == [t.kind for t in expected.tokens]
    assert actual.messages == expected.messages and actual.names == expected.names

def test_offsets_after_accents_and_emoji():
    tree = rebuild("# café 😀\nname = 'ü'\n", "python")
    assert [leaf.text.decode() for leaf in named_leaves(tree)][1] == "name"

def test_too_deep_is_still_refused(monkeypatch):
    monkeypatch.setattr(parsing, "parse_tree", rebuilt_parse_tree)
    with pytest.raises(SourceError, match="deeply nested"):
        parsing.parse("x = " + "(" * 600 + "1" + ")" * 600, "python")
```

- [ ] **Step 2:** Run `python -m pytest tests/test_browser_parser.py` in `engine/`. Expected: import error.
- [ ] **Step 3: Implement.** The node class needs only what the engine uses: `type`, `text`, `start_byte`, `end_byte`, `start_point`, `end_point`, `children`, `named_children`, `child_count`, `has_error`, `child_by_field_name`, `children_by_field_name`; the tree needs `root_node` and `walk()` with the three cursor moves used by `_check_depth`. In `parsing.py`, import `parse_tree` from `browser_parser` when `sys.platform == "emscripten"`, otherwise from `native_parser`. Size, language and depth checks stay in `parsing.py`.
- [ ] **Step 4:** Run the whole engine suite. Expected: all pass, 1 skipped.
- [ ] **Step 5:** Commit `feat: let the engine use syntax trees parsed in a browser`.

### Task 2: Analyse a class in steps, with JSON in and out

**Files:** Modify `engine/codedna/batch.py`, `graph.py`, `__init__.py` (`__version__ = "0.2.0"`), `engine/pyproject.toml` (same version). Create `engine/codedna/web.py`, `engine/tests/test_web.py`.

**Interfaces**
- `batch.prepare_submission(sub, starter, thorough=False) -> tuple[Prepared, Profile]`, raising `SourceError` or `ValueError`.
- `batch.choose_pairs(prepared, common, min_shared, max_full_pairs) -> tuple[str, list[tuple[int, int]]]`.
- `batch.finish(prepared, failed, profiles, chosen, comparisons, common, method, seconds) -> BatchResult`. Here `prepared` is a list of `(name, Prepared)`.
- `graph.groups(result, threshold) -> list[list[str]]`, also used by `build_graph`.
- `web.py`:
  - `prepare_slice(request: str) -> bytes`; request `{"submissions": Submission[], "starter": SourceFile[]}`
  - `load(parts: list[bytes]) -> str`, giving `{"pairs": int, "method": str}`
  - `compare_range(start: int, end: int) -> bytes`
  - `finish(chunks: list[bytes]) -> str`, giving a `ClassResult`
  - `explain_pair(request: str) -> str`, giving a `PairDetail`; request `{"a": Submission, "b": Submission, "starter": SourceFile[], "percentile": float, "standout": float | null}`

The byte strings are pickles passed only between workers of one run.

- [ ] **Step 1: Write the failing tests.** `CLASS` has 8 short submissions in mixed languages, one two-file project, one unsupported file, and two submissions with times.

```python
def run(class_, slices=3):
    parts = [web.prepare_slice(json.dumps({"submissions": s, "starter": []}))
             for s in split(class_, slices)]
    n = json.loads(web.load(parts))["pairs"]
    chunks = [web.compare_range(i, min(i + 5, n)) for i in range(0, n, 5)]
    return json.loads(web.finish(chunks))

def test_steps_match_analyse_batch():
    got, want = run(CLASS), analyse_batch(as_submissions(CLASS), workers=1)
    assert [(p["a"], p["b"], p["score"], p["standout"]) for p in got["pairs"]] == \
           [(p.a, p.b, p.comparison.score, p.standout) for p in want.pairs]
    assert sum(p["review"] for p in got["pairs"]) == len(want.to_review())
    assert got["failed"] == want.failed

def test_groups_cover_every_slider_step():
    assert list(run(CLASS)["groups"]) == [f"{0.30 + 0.05 * i:.2f}" for i in range(14)]

def test_details_use_placeholders_and_never_hint_at_direction():
    text = json.dumps(list(run(CLASS)["details"].values()), ensure_ascii=False)
    assert "⟦A⟧" in text and "asha" not in text
    assert "more typical of edited versions" not in text
    assert "was submitted" in text          # the timeline itself is kept

def test_explain_pair_equals_the_stored_detail(): ...   # same JSON for one review pair
def test_project_lines_map_back_to_files(): ...         # filesA == [{path, first, last}, ...]
def test_one_bad_file_does_not_stop_the_class(): ...    # RecursionError is reported in "failed"
def test_one_or_no_submissions_gives_no_pairs(): ...    # pairs == [], no exception
```

- [ ] **Step 2:** Run them. Expected: `No module named 'codedna.web'`.
- [ ] **Step 3: Implement.** A submission with one file is passed as a string with its detected language; several files as a dict. Explain with `Profile` copies named `⟦A⟧` and `⟦B⟧`, and a `Direction` whose evidence keeps only `"timestamps"`. Pass `percentile` and `standout` to `explain`. `regions` keeps only `kind == "sequence"`. Store `details` for at most the first 200 review pairs.
- [ ] **Step 4:** Run the whole engine suite. Expected: all pass, 1 skipped.
- [ ] **Step 5:** Commit `feat: analyse a class in steps, with a JSON interface for the website`.

### Task 3: The engine runs in a browser and gives the same scores

**Files:** Create `web/` (Vite React TypeScript project), `web/scripts/prepare-assets.mjs`, `web/src/engine/types.ts`, `web/src/engine/worker.ts`, `web/vercel.json`, `web/scripts/serve.mjs`, `web/tests/parity/{corpus,expected}.json`, `web/scripts/build_parity.py`, `web/e2e/parity.spec.ts`, `web/THIRD_PARTY.md`. Modify `.gitignore` (`web/public/vendor/`, `web/test-results/`).

**Interfaces**
- Worker messages: `{id, op, args}` answered by `{id, ok: true, value}` or `{id, ok: false, error}`. `op` is `"init"` or a function name from `web.py`.
- `npm run assets`, `npm run dev`, `npm run build`, `npm run serve` (serves `dist/` with the headers from `vercel.json`), `npm test`, `npm run e2e`.

- [ ] **Step 1: Create the corpus.** 40 short programs written for this project, 8 per language, without syntax errors. Include accents and emoji, Windows line endings, helper functions, a C macro, and 400 nested brackets. `build_parity.py` writes every pair's score from the normal engine to `expected.json`.
- [ ] **Step 2: Write the failing browser test**, for Chromium and Firefox:

```ts
test("browser scores match the normal engine", async ({ page }) => {
  await page.goto("/parity.html");                        // built only when PARITY=1
  const actual = await page.evaluate(() => window.runParity());
  expect(actual.length).toBe(780);
  actual.forEach((s, i) => expect(Math.abs(s - expected[i])).toBeLessThan(1e-9));
});
```

- [ ] **Step 3:** Run `npm run e2e -- parity`. Expected: fail, page missing.
- [ ] **Step 4: Implement the worker.** `parseFlat` walks web-tree-sitter's cursor in pre-order and returns the rows described in Task 1. Every asset loads from `/vendor/`.
- [ ] **Step 5: Set the policy** in `vercel.json` for every path:
  `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, plus `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.
  If Pyodide needs `'unsafe-eval'`, allow it only on the worker script's own response, never on the page, and record that in `SECURITY.md`.
- [ ] **Step 6:** Run the test in both browsers. Expected: pass.
- [ ] **Step 7:** List Pyodide, the parsers and other shipped libraries with their licences in `THIRD_PARTY.md`.
- [ ] **Step 8:** Commit `feat: run the engine in a browser with scores checked against the normal engine`.

### Task 4: Compare a whole class across workers

**Files:** Create `web/src/engine/pool.ts`, `web/src/engine/analyse.ts`, their `.test.ts` files, `web/e2e/speed.spec.ts`.

**Interfaces**
- `workerCount(cores: number, memoryGb?: number): number`
- `class Pool { static start(size: number, onProgress?: (done: number) => void): Promise<Pool>; call<T>(worker: number, op: string, args: unknown[]): Promise<T>; readonly size: number; stop(): void }`
- `analyseClass(subs: Submission[], starter: SourceFile[], opts: { onProgress(p: Progress): void; signal: AbortSignal; startPool?: typeof Pool.start }): Promise<ClassResult>`
- `type Progress = { stage: "loading" | "reading" | "comparing"; done: number; total: number }`
- `explainPair(result: ClassResult, pair: PairSummary, subs: Submission[], starter: SourceFile[]): Promise<PairDetail>`: the stored detail if there is one, otherwise asks the engine.
- `warmUp(): void` starts one worker in the background; `analyseClass` reuses it.

- [ ] **Step 1: Write the failing tests** with a fake pool:

```ts
expect(workerCount(16)).toBe(8);  expect(workerCount(4)).toBe(3);
expect(workerCount(1)).toBe(1);   expect(workerCount(8, 4)).toBe(3);   // 4 GB or less: at most 3
test("every pair is compared exactly once, and chunks are finished in order");
test("a crashed worker causes one retry with half the workers");       // sizes seen: [8, 4]
test("a second crash is reported in plain words");
test("cancelling stops all workers and rejects with AbortError");
test("a stored detail does not start the engine");
```

- [ ] **Step 2:** Run `npm test`. Expected: fail.
- [ ] **Step 3: Implement.** Slices keep submission order. Workers take the next range when free, with ranges of about `pairs / (workers × 8)`. Worker 0 runs `finish`.
- [ ] **Step 4: Speed check.** `speed.spec.ts` reads PROGpedia from `CODEDNA_BENCH_DATA` and is skipped when that is missing. It runs 200 Java submissions with 4 workers and expects under 120 s after loading, including regions and reasons, which the early test did not time. Record the time and the peak memory in `WEBSITE.md`.
- [ ] **Step 5:** Run both. Expected: pass. If the speed check fails, stop and discuss it before Task 5.
- [ ] **Step 6:** Commit `feat: compare a class across browser workers`.

### Task 5: Turn a zip, folder or files into submissions

**Files:** Create `web/src/intake/read.ts`, `group.ts`, `times.ts` and their `.test.ts` files.

**Interfaces**
- `readUpload(files: File[]): Promise<SourceFile[]>`, throwing `IntakeError` with a message safe to show.
- `decode(bytes: Uint8Array): string | null` (null for binary files).
- `groupFiles(files: SourceFile[]): Draft[]` with `type Draft = { name: string; files: SourceFile[]; languages: string[]; problem: string | null }`
- `nameProblems(drafts: Draft[]): Record<number, string>`
- `readTimes(csv: string, names: string[]): { times: Record<string, string>; problems: string[] }` with ISO times.

- [ ] **Step 1: Write the failing tests:**

```ts
group("lab4/asha/Main.java", "lab4/asha/Util.java", "lab4/bilal/a.py")  // 2: asha (2 files), bilal
group("asha.py", "bilal.java")                        // names keep the extension
group("asha/src/Main.java", "dev.py")                 // folders and loose files together
group("__MACOSX/asha/._a.py", "asha/.DS_Store", "asha/node_modules/x.js", "asha/a.py")  // 1 file
group("चित्रा\\a.py")                                   // folder चित्रा, file a.py
group("esha/notes.pdf")                               // problem: "No supported source files"
decode(utf8WithBom); decode(utf16leWithBom); decode(windows1252("é"));  // all readable
decode(bytesWithNul)                                  // null
"a\r\nb".split("\n").length === 2                      // line numbers match the engine
test("a zip inside a student's folder is unpacked once, a zip inside that is not");
test("over 200 MB unpacked or 20,000 files is refused while unpacking, before memory fills");
test("a damaged or password-protected zip gives a plain message");
test("duplicate names, ignoring case and outer spaces, are a problem for both rows");
test("times: header optional, DD/MM/YYYY refused as ambiguous, unknown names reported");
```

- [ ] **Step 2:** Run `npm test`. Expected: fail.
- [ ] **Step 3: Implement** with `fflate` streaming, counting bytes as they unpack instead of trusting the sizes stated in the zip. Skip folders `node_modules`, `__MACOSX`, `__pycache__`, `build`, `dist`, `target`, `bin`, `obj`, `venv`, and any name starting with a dot. Accept `YYYY-MM-DD HH:MM[:SS]` and ISO times, read as local time when no zone is given.
- [ ] **Step 4:** Run. Expected: pass.
- [ ] **Step 5:** Commit `feat: read submissions from zips, folders and files`.

### Task 6: Saved classes and backup files

**Files:** Create `web/src/store/db.ts`, `web/src/store/saveFile.ts` and their `.test.ts` files (with `fake-indexeddb`).

**Interfaces**
- `type SavedClass = { id: string; title: string; createdAt: string; submissions: Submission[]; starter: SourceFile[]; result: ClassResult | null; changedAt: string; backedUpAt: string | null }`
- `type Review = { status: "none" | "looked" | "followup" | "clear"; note: string; updatedAt: string }`
- `listClasses()`, `getClass(id)`, `putClass(c)`, `deleteClass(id)`; `getReviews(classId): Promise<Record<string, Review>>`, `putReview(classId, key, review)`; `needsBackup(c: SavedClass, persisted: boolean): boolean`; `askToPersist(): Promise<boolean>`
- `toFile(c: SavedClass, reviews): Uint8Array`, `fromFile(bytes): { class: SavedClass; reviews: Record<string, Review> }`, throwing `SaveFileError`.

- [ ] **Step 1: Write the failing tests:**

```ts
test("reviews saved from two connections to different pairs both survive");
test("replacing a class's result keeps its reviews");
test("deleting a class deletes its reviews");
test("a class and its reviews survive toFile then fromFile");
test("opening a file never replaces a saved class: it gets a new id");
test("a newer format version, wrong shape or cut-off file gives SaveFileError");
test("a file that unpacks to more than 300 MB is refused");
test("needsBackup: true when changed since the last backup, or not persisted and never backed up");
test("a full disk gives StorageFullError and leaves the previous version intact");
```

- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3: Implement.** Reviews live in their own store with key `[classId, pairKey]`, so tabs never overwrite each other's pairs. The file is gzipped JSON `{format: "codedna-class", version: 1, class, reviews}`. Check every field's type when opening; ignore unknown fields.
- [ ] **Step 4:** Run. Expected: pass.
- [ ] **Step 5:** Commit `feat: save classes in the browser and to backup files`.

### Task 7: Home, New class and Results pages

**Files:** Create `web/src/App.tsx`, `web/src/route.ts`, `web/src/styles.css`, `web/src/pages/{Home,NewClass,Results}.tsx`, tests beside them, `web/e2e/class.spec.ts`.

**Interfaces**
- Hash routes: `#/`, `#/new`, `#/class/:id`, `#/class/:id/pair/:index`, `#/class/:id/pair/:index/report`, `#/benchmarks`. `index` is the position in `result.pairs`, so student names never enter the address. `:id` may be `sample`.
- `useClass(id): { class, reviews, saveReview(key, review), error }`, used by Tasks 8 to 10.

- [ ] **Step 1: Write the failing page tests.** Exact wording:
  - Privacy: "Your students' code never leaves this computer."
  - Results: "This list can miss copies, especially on short tasks. A pair that isn't listed has not been cleared."
  - Nothing flagged: "No pair stands out in this class. That doesn't mean nothing was shared."
  - Under 5 submissions: "With fewer than 5 submissions there is no usual score to compare with, so pairs are ranked by score alone."
  - Over 316: "This is a large class. It will take longer, and weaker matches may be skipped."
  - Shared computer: "Anyone who uses this browser can open saved classes."

```ts
test("compare is disabled while two rows share a name");
test("rename and remove change what is compared");
test("the class is saved before comparing starts");
test("closing the tab while comparing asks first; afterwards it doesn't");
test("To review, All pairs, Skipped and search show the right rows");
test("if the engine fails to load, the message links to the sample class");
test("a class saved by another engine version offers Compare again and keeps reviews");
test("Delete class asks first");
```

- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3: Implement** the layouts in the spec. Home calls `warmUp()` once the page is idle. Show 100 rows at a time.
- [ ] **Step 4: Browser test:** upload a generated zip of 12 students, compare, reload, and find the same results. Expected: pass in both browsers.
- [ ] **Step 5:** Commit `feat: home, new class and results pages`.

### Task 8: Pair page

**Files:** Create `web/src/pages/Pair.tsx`, `web/src/components/{CodeView,Reasons,ReviewForm}.tsx`, `web/src/engine/names.ts`, and tests.

**Interfaces**
- `fillNames(text: string, a: string, b: string): string`, one pass, so a name containing `⟦B⟧` isn't replaced again.
- `<CodeView files spans regions side active onPick />`, reused by the report.

- [ ] **Step 1: Write the failing tests:**

```ts
test("picking a region or a reason scrolls both sides to it");
test("regions carry a number as well as a colour; overlapping regions show both numbers");
test("a project shows each file's own name and line numbers");
test("code containing <img onerror> is shown as text");
test("status saves at once; the note saves 500 ms after typing stops and when leaving");
test("a pair without a stored detail shows progress, then the detail");
test("next and previous follow the review list");
```

- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3: Implement.** Split text on `"\n"` and number from `FileSpan.first`, as the engine does. No syntax colouring in this release. Stack the two sides below 800 px.
- [ ] **Step 4:** Run. Expected: pass.
- [ ] **Step 5:** Commit `feat: side-by-side pair page with reasons, marks and notes`.

### Task 9: Groups and the printable report

**Files:** Create `web/src/components/Groups.tsx`, `web/src/pages/Report.tsx`, print rules in `styles.css`, and tests.

- [ ] **Step 1: Write the failing tests:**

```ts
test("the slider runs from 0.30 to 0.95 and starts at 0.50");
test("the list names the same members as the graph");
test("links are pairs whose score is at least the slider value; no source is shown");
test("hiding a name replaces it everywhere outside the code and file names");
test("the report warns: 'Names inside the code or file names are not hidden.'");
test("notes are left out unless 'Include my notes' is ticked");
test("the report shows engine version, date, limits, and times only if known");
```

- [ ] **Step 2:** Run. Expected: fail.
- [ ] **Step 3: Implement.** Use `result.groups` for members and `d3-force` for positions. Draw without movement when the visitor prefers reduced motion. Limits text: "A score describes similarity in structure. It does not show how the similarity came about, or who wrote the code first. Short solutions to the same task often look alike."
- [ ] **Step 4:** Run, and check a PDF made by Playwright: no code line is cut off at the page edge. Expected: pass.
- [ ] **Step 5:** Commit `feat: groups view and printable report`.

### Task 10: Sample class and benchmarks page

**Files:** Create `web/sample/<student>/*`, `web/sample/times.csv`, `web/scripts/build_sample.py`, `web/public/sample.json`, `web/src/pages/Benchmarks.tsx`, and tests.

- [ ] **Step 1: Write the sample.** 14 invented students solve "report the average, highest and lowest mark, and how many passed". Include a Java to Python translation, a C to C++ copy with helper functions split, a light rename, two honest look-alikes, and one unsupported file.
- [ ] **Step 2: Write the failing tests:**

```python
def test_sample_is_up_to_date(): ...     # build_sample output equals the committed sample.json
def test_sample_shows_what_it_should():  # all three related pairs are in to_review; look-alikes are not
```
```ts
test("the sample opens without starting the engine, even for pairs outside the review list");
test("the sample page says it is invented, and that marks on it are not saved");
```

- [ ] **Step 3: Implement.** The sample stores the detail of **every** pair. If the engine doesn't flag the pairs as expected, report that and adjust the sample programs, never the engine. Save review marks for the sample in memory only.
- [ ] **Step 4: Benchmarks page.** Copy the accuracy table, the hidden-copy table and the limits from `BENCHMARKS.md`, inside `data-claims`. A test compares the page's headline numbers with the Markdown file.
- [ ] **Step 5:** Run. Expected: pass, with the sample open in under 2 s in Playwright on a simulated 10 Mbit/s connection.
- [ ] **Step 6:** Commit `feat: sample class and benchmarks page`.

### Task 11: Whole journey, privacy, accessibility and docs

**Files:** Create `web/e2e/{journey,privacy,access,wording}.spec.ts`, `web/README.md`. Modify `README.md`, `docs/{LEARN,SECURITY,DECISIONS,WEBSITE}.md`.

- [ ] **Step 1: Write the tests**, for Chromium and Firefox:

```ts
test("zip, results, pair, mark, reload, report, save to file, delete, restore");
test("privacy: a full class makes no request to another address, and no request URL or body "
   + "contains a marker placed in a student's name, file name and code");
test("privacy: a request to another address from the page or a worker is blocked by the policy");
test("access: axe finds no serious problem on any page; the journey works by keyboard alone");
test("wording: no page shows a word from explain.BANNED outside data-claims");
```

- [ ] **Step 2:** Run everything: engine suite, `npm test`, `npm run build`, `npm run e2e`. Fix what fails in the file that owns it.
- [ ] **Step 3: Try it by hand** with a real class from PROGpedia, checking each item under "Done when" in the spec.
- [ ] **Step 4: Update the docs.** README: status, website section, how to run it. `SECURITY.md`: the browser as the place where student code is read. `DECISIONS.md`: browser-only analysis, plain-data save files, no source estimate on the site, Code Tester in a second release. `LEARN.md`: Phase 5 in the existing style.
- [ ] **Step 5:** Commit `test: full journey, privacy and accessibility checks` and `docs: describe the website`.

**Publishing is not part of this plan.** It needs a separate go-ahead once Task 11 passes.
