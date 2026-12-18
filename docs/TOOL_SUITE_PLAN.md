# Tool Suite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the website's front as the brief's tool suite (seven tool pages with one two-panel layout, a landing page and plain pages) in direction B, over the unchanged engine and store.

**Architecture:** A new app shell (top navigation, tool tabs, theme) and a small UI kit (tool layout, score rings, legend, code editor) wrap the existing engine pool, store, intake and tester. Two new engine calls serve the two-file tools. Old addresses keep working.

**Tech Stack:** React 19, Vite 8, TypeScript, Tailwind CSS 4 (build time), Framer Motion, CodeMirror 6, Cytoscape.js, `@fontsource` fonts; engine in Python via Pyodide; pytest, Vitest, Playwright, axe, Lighthouse.

**Spec:** [TOOL_SUITE.md](TOOL_SUITE.md). Background: [WEBSITE.md](WEBSITE.md), [CODE_TESTER.md](CODE_TESTER.md), the brief's Phase 5.

## Global Constraints

- Nothing leaves the browser: no request carries student data; every request goes to the site itself.
- The site's security policy stays as it is (`style-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`); no page may cause a policy violation.
- Every current feature keeps working, and every existing unit and browser test keeps passing or is updated to the new layout without losing what it checks.
- `explain.BANNED` words never appear outside `data-claims` or code. No estimated source, no "who copied" wording. No red for scores.
- Direction B tokens from TOOL_SUITE.md; dark by default, light theme complete; text contrast 4.5:1.
- Motion only through Framer Motion or CSS that stops under `prefers-reduced-motion: reduce`.
- Keyboard: every control reachable and usable; focus visible; Lighthouse 95+ (performance, accessibility, best practices, SEO) on the landing page.
- Commit style `feat:` / `fix:` / `test:` / `docs:`; Sandeep Rout is the only author; nothing is pushed without a go-ahead.

## Review Focus

1. Pasted code in the wrong language (Python pasted, menu says Java): the person sees why nothing matched and can fix the menu (Task 4).
2. Two identical files, or one empty file: score 1.00 or a clear "nothing to compare", never a crash (Task 4).
3. A class with hundreds of students in Copy Graph and the heatmap: still usable, readable and fast (Tasks 6, 7).
4. Theme switched while a gauge animates, or reduced motion on: final values always shown (Task 3).
5. Old bookmarks (`#/new`, `#/class/x/pair/3/report`) and saved classes from the live site still open (Tasks 1, 6).

---

### Task 1: Shell, theme and design tokens

**Files:** Modify `web/package.json`, `web/vite.config.ts`, `web/src/App.tsx`, `web/src/route.ts`, `web/src/main.tsx`. Create `web/src/ui/theme.ts`, `web/src/ui/Shell.tsx`, `web/src/ui/tools.tsx`, `web/src/styles/tokens.css`. Replace `web/src/styles.css` gradually (old classes keep working until their pages move).

**Interfaces — produces:** `TOOLS: {id, path, label, short, icon}[]` (seven tools); `useTheme(): {theme: "dark"|"light", toggle()}`; `<Shell>` with top nav (Tools, Benchmarks, Docs, About, Privacy, theme button) and the tool tab row on tool pages; `route.ts` maps `#/new` to `#/tools/batch`.

- [ ] Failing tests: each tool path renders its tab as `aria-current="page"`; `#/new` shows Batch Check; unknown path shows "Page not found"; theme defaults to the system setting, toggles, and is remembered; a browser test records `securitypolicyviolation` events on every page and expects none.
- [ ] Implement; fonts from `@fontsource` (Space Grotesk 500–700, Inter 400–600, IBM Plex Mono 400–500), Tailwind theme from the tokens.
- [ ] Run unit tests and the policy browser test; commit `feat: tool suite shell and theme`.

### Task 2: Engine calls for two programs

**Files:** Modify `engine/codedna/web.py`, `engine/codedna/similarity.py` (expose signals only if not already returned), `web/src/engine/analyse.ts`, `web/src/engine/types.ts`. Test `engine/tests/test_web_pair.py`, `web/src/engine/analyse.test.ts`.

**Interfaces — produces:** `web.compare_pair(request) -> {score, signals: {structure: float|None, tokens: float}, detail: PairDetail, problems: {a?: str, b?: str}}` for `{a: Submission, b: Submission, starter}`; tokens = weighted mean of `tiling` and `fingerprints` with the engine's weights. TS `comparePair(a, b, starter?) -> Promise<PairComparison>`.

- [ ] Failing tests: identical programs score 1.0 with both signals 1.0; a Java and a Python translation from the sample class score as the class comparison does (same score to 1e-9); an empty file gives a problem, not an exception; a syntax error is reported per side.
- [ ] Implement; commit `feat: compare two programs with their signals`.

### Task 3: UI kit

**Files:** Create `web/src/ui/{ToolPage,ScoreRings,Legend,CodeEditor,LanguageMenu,State}.tsx`, `web/src/ui/detect.ts` and tests.

**Interfaces — produces:**
- `<ToolPage title subtitle left right below?>`: the two-panel layout; panels stack under 900 px.
- `<ScoreRings score structure tokens behaviour?>`: three animated rings and the number; `role="img"` with every value in its name; final values shown at once under reduced motion.
- `<Legend items>`; `<State kind="empty"|"loading"|"error" …>`.
- `<CodeEditor value language onChange? readOnly? marks={id, lines, tint}[] active? onPick?(id)>` on CodeMirror 6 with the five languages.
- `detectLanguage(text): Language | null` (null when unsure).

- [ ] Failing tests: rings name every value; reduced motion renders final values; editor shows marks and reports picks by keyboard; detection: clear samples of all five languages, and null for a two-line ambiguous snippet.
- [ ] Implement; browser test: the editor causes no policy violation; commit `feat: UI kit for the tool pages`.

### Task 4: Similarity Check and Cross-Language Check

**Files:** Create `web/src/tools/Similarity.tsx` (both modes) and tests.

- [ ] Failing tests: paste or upload two files, Compare shows the rings, legend and reasons; matched regions are marked in both editors and picking one shows its partner; Cross-Language refuses two files in the same language with a reason; wrong-language hint when nothing parsed; identical files; an empty side; "Use an example" fills both.
- [ ] Implement; commit `feat: Similarity and Cross-Language Check`.

### Task 5: Behaviour of two programs

**Files:** Create `web/src/tester/behaviour.ts`, `web/src/tools/Behaviour.tsx` and tests. Modify `Similarity.tsx`.

**Interfaces — produces:** `compareBehaviour(a: SourceFile[], b: SourceFile[], inputs: string[], options) -> {same: number, total: number, cases: {input, a: RawCase, b: RawCase, same: boolean}[]}` built on `runTests` with two submissions; outputs compared with the judge's normal form (numbers as numbers).

- [ ] Failing tests: equal outputs counted; a crash on one side is "different"; non-Python says why it can't run; the legend's behaviour ring appears only after a run.
- [ ] Implement; commit `feat: compare how two programs behave`.

### Task 6: Batch Check

**Files:** Create `web/src/tools/Batch.tsx`, `web/src/ui/Heatmap.tsx`; move the class flow (`NewClass`, `Results`, `PairTable`, `Groups`) into the new layout; keep `Results` routes.

- [ ] Failing tests: saved classes listed with backup warnings; a zip flows to the ranked list as today; filters by language, score and mark; the heatmap names a pair on focus and opens it; a 400-student class draws the heatmap from canvas in under 1 s; all `App.test`, `Results` and journey checks still pass.
- [ ] Implement; commit `feat: Batch Check with heatmap and filters`.

### Task 7: Copy Graph

**Files:** Create `web/src/tools/Graph.tsx` (Cytoscape), tests.

- [ ] Failing tests: class picker; slider steps through the engine's groups; arrows only between students with both times, labelled "submitted earlier"; a timeline row per group; a list of groups that keyboard and screen-reader users can use instead of the canvas; 400 students lay out in under 2 s.
- [ ] Implement; commit `feat: Copy Graph`.

### Task 8: Code Tester page

**Files:** Create `web/src/tools/Tester.tsx`; reuse `TestsTab` for "Test a class" and Task 5 for "Compare two programs".

- [ ] Failing tests: class picker then the existing Tests tab; compare-two mode; a run keeps going across pages as today.
- [ ] Implement; commit `feat: Code Tester page`.

### Task 9: Explain Match

**Files:** Create `web/src/tools/Explain.tsx`; the pair page (`#/class/:id/pair/:n`) renders it with that pair chosen.

- [ ] Failing tests: pick a class and a pair, or two files; reasons in the engine's words with "Show in the code"; "From your tests" first when present; marks and notes saved as today; Previous/Next through the review list; the report link.
- [ ] Implement; commit `feat: Explain Match`.

### Task 10: Templates

**Files:** Modify `web/src/store/db.ts` (version 4: `templates` store), create `web/src/tools/Templates.tsx`; Batch Check offers saved templates.

- [ ] Failing tests: save, list, rename, delete a template; upgrade from version 3 keeps everything; Batch Check uses a chosen template as starter code; the preview counts the lines it removes from one submission.
- [ ] Implement; commit `feat: Templates`.

### Task 11: Landing page and plain pages

**Files:** Create `web/src/pages/{Landing,Docs,About,Privacy}.tsx`, `web/src/ui/Pipeline.tsx`; restyle `Benchmarks.tsx` (charts) and `Report.tsx`.

- [ ] Failing tests: hero links; the live demo compares two sample programs without uploading anything; the pipeline shows its final step under reduced motion; benchmark numbers match `BENCHMARKS.md`'s claims word for word in their conditions; FAQ opens by keyboard; the report prints in light colours.
- [ ] Implement; commit `feat: landing page, docs, about and privacy`.

### Task 12: Whole check and documents

- [ ] Browser tests updated for every journey, in Chromium and Firefox; wording, privacy, access (both themes), keyboard and policy checks cover every new page.
- [ ] Screenshot every page in both themes at desktop and phone width; review and fix.
- [ ] Lighthouse on the landing page: 95+ in all four categories.
- [ ] Documents: `WEBSITE.md` (now the tool suite), `DECISIONS.md` (from 56), `LEARN.md` (section in the usual shape), `README.md`.
- [ ] Run everything; commit `docs: describe the tool suite`.

## Done when

- Every page of the brief's Phase 5 exists in direction B, in both themes, and passes the checks above.
- Everything the live site does today still works.
- One independent review of the branch is finished and its important findings are fixed.
