# CodeDNA, all in one: design

**Status:** step 1 was approved on 2026-12-29 and is built. It was published on 2026-12-30. Step 2 was published the same day: see [TEXT_TOOLS.md](TEXT_TOOLS.md). Steps 3 and 4 are not designed in detail.

## Why

CodeDNA compares code well, but a teacher still needs other tools for essays, writing and marks. The aim
is one app that covers what Grammarly, Turnitin, Copyleaks, Codequiry, CodeGrade, MOSS, JPlag and Dolos
are used for, as far as that can be done honestly and at low cost.

## The four steps

Each step is designed, approved and published before the next one starts.

| Step | What it adds | Leaves the browser? |
|---|---|---|
| **1. Stronger code checking** | Five more languages, comparing with earlier classes, spreadsheet export, a command-line version | No |
| **2. Text tools** | Text Similarity, Writing Check, reading PDF and Word files | No |
| **3. Grading tools** | Marks from tests, rubrics, feedback comments, export for Moodle and Canvas. See [GRADING.md](GRADING.md) | No |
| **4. Online extras** | Search public GitHub code; AI rewriting of the person's own text. See [ONLINE_EXTRAS.md](ONLINE_EXTRAS.md) | **Yes, only after a warning** |

### Rules for step 4 (decided 2026-12-29)
- Both are off until used, and ask **every time**. The question shows the exact text to be sent and who gets it.
- Every other tool keeps working without them, and still sends nothing.
- The Privacy page, SECURITY.md and every "nothing is uploaded" sentence change in the same release.
- GitHub search sends a few chosen lines, never a whole class or a student's name. It finds close to exact
  text only, so "nothing found" must never read as "original".
- AI rewriting costs money per use. It needs a spending limit, agreed before it is built.

### Left out
- **AI-written code detection** (decision 6 stands): it can blame honest students.
- **A web-wide plagiarism database** like Turnitin's: it can't be built at this size.

---

# Step 1: stronger code checking

## Goals
- Teachers of C#, TypeScript, Go, PHP and Kotlin can use every comparing tool.
- A teacher can see whether this year's work matches an earlier class.
- Results open in Excel or Google Sheets.
- A developer can run the same check without the website.

## Not in step 1
- Running the new languages in the Code Tester. It stays Python only.
- Any change to the score, its weights or the review thresholds.
- Any upload, account feature or new server code.

## It has failed if
- A score between two programs in today's five languages changes.
- A new language is offered without a measured result next to it.
- A student is listed for review only because of their own earlier work.
- The first page load gets heavier for people who don't use the new languages.

## Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. Extend the present engine** | Each language needs careful mapping, but cross-language comparing and explanations work for all | **Recommended** |
| B. Compare new languages by plain tokens | Quick to add many languages; no cross-language matches and weaker reasons, so scores would mean different things | Not chosen |
| C. Use another tool's engine, such as Dolos, for them | Less work; two kinds of score in one class, and no cross-language matches | Not chosen |

## 1. Five more languages

C# (`.cs`), TypeScript (`.ts`, `.tsx`), Go (`.go`), PHP (`.php`) and Kotlin (`.kt`).

- Ready-made parsers exist for all five, for Python and for the browser. The same version must be used
  in both, or the two could disagree. This is checked first for Kotlin, whose packages differ most.
- A parser is downloaded only when a file needs it. Uncompressed sizes: C# 5.6 MB, Kotlin 3.4 MB,
  TypeScript 1.4 MB for each of its two parsers, PHP 1.0 MB, Go 0.2 MB.
- Order: TypeScript, C#, Go, PHP, Kotlin. The first two are closest to languages CodeDNA already reads.

**Honest accuracy.** XLCoST also has C# and PHP programs, which the benchmarks have not used, so those
two get a real test. No such set has been found for TypeScript, Go and Kotlin. Until one is measured,
they carry the label **"New: accuracy not measured yet"** in the language menu and on the Benchmarks page.

## 2. Compare with earlier classes

In Batch Check, under starter code:

```
  Earlier classes (optional)
  [x] Lab 4, 2025        62 submissions
  [ ] Lab 4, 2024        58 submissions
  [ Add a saved .codedna file ]
```

- Each new submission is compared with each earlier one. Two earlier submissions are never listed.
- Results get a new tab, **Earlier classes**, showing the class name beside the student's name.
- The main review list, its ranking and the graph stay as they are.
- A match with the same name in an earlier class is marked "same name: may be their own work".
- The new class keeps a copy of only the earlier submissions that matched, so a report still opens if the
  earlier class is deleted. Deleting the new class deletes these copies.
- Over 50,000 pairs in total, the page asks the teacher to pick fewer classes. It never skips pairs silently.
- Saved classes and `.codedna` files from today must still open.

## 3. Spreadsheet export

An **Export to spreadsheet** button on class results saves one CSV file: both names, score, stands out,
listed for review, the teacher's status, and the class name for earlier matches.

- Notes are left out unless the teacher ticks a box, as in reports.
- Names that begin with `=`, `+`, `-` or `@` are made safe, so a spreadsheet can't run them as formulas.
- The first line of the file says that scores are evidence for a person to review.

## 4. Command-line version

```
codedna compare a.py b.java
codedna class submissions/ --starter starter/ --csv results.csv
```

- It uses the same engine, so its scores equal the website's.
- It never runs submitted code and never uses the network.
- It is installed from the GitHub repository. The name `codedna` is taken on PyPI, so publishing there
  is left for later.

## Checks before it goes live

- Today's scores: every benchmark and sample pair in the five present languages gives the same score.
- Each new language: the same small programs as the present languages, with loops, functions, classes and
  collections, must match their Python versions, and unrelated programs must stay low.
- The browser and the normal engine agree for all ten languages.
- Earlier classes: same names, a deleted earlier class, a full browser, and an old `.codedna` file.
- All unit tests, then browser tests in the five browsers, in light, dark and glow, and in a narrow window.
- Docs, licences, the Benchmarks page and the front page's list of languages are brought up to date.

## Order of work

1. Spreadsheet export
2. Command-line version
3. TypeScript and C#, then Go and PHP, then Kotlin, each with its measurements
4. Earlier classes
5. Full check, then approval to publish
