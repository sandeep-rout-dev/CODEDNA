# CodeDNA website: design (Phase 5)

**Status:** approved on 2026-12-16, including the items marked *(proposed)*. Built and published.

**The pages below are the first version.** The site was then rebuilt as a suite of seven tools: see [TOOL_SUITE.md](TOOL_SUITE.md) for its pages, look and addresses. Everything here about intake, saving, privacy, testing and limits still holds. This class workflow is now Batch Check and Explain Match.

## Why

The engine works, but using it means writing Python. The website has two audiences:

1. **Teachers**, who need to review a class fairly over several days.
2. **Recruiters**, who need to see what CodeDNA does within a minute.

One public link serves both. Analysis happens inside the visitor's browser, so **student code never leaves the teacher's computer**.

### Assumed teacher *(proposed)*
A college teacher with 30 to 200 submissions per assignment, in a zip or a folder, who reviews them alone.

## Goals

- From a zip to a ranked review list without an account, an install or any code.
- Every flagged pair can be understood, judged and noted by a person.
- Work survives closing the tab, and can be backed up or moved.
- A printable report for one pair that is fair to both students.
- A sample class that opens immediately.

### Not in the first release
- **Code Tester.** Python in the browser comes in the second release. Until then the site must not advertise shared wrong answers.
- Accounts, sharing between teachers, or comparing with earlier years.
- Plagiarism verdicts, "who copied" estimates, AI-written code detection, web search.

### It has failed if
- Any student code or name is sent over the network.
- A page reads like an accusation, or "nothing flagged" reads like "nothing copied".
- A teacher loses review notes without having been warned.

## Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. Runs in the browser** | Private and nearly free to host; slow first load, work stays in one browser | **Chosen** |
| B. Accounts and a server | Work available anywhere; we would store students' data and have to protect it | Rejected for now |
| C. Installed program | Private and fast; many teachers won't install it | Fallback if A proves too slow |

### Evidence for A
A throwaway test ran the unchanged engine in a Chromium browser, with a small adapter for the parsers. Times are for real Java submissions (PROGpedia) and exclude loading.

| Class | 4 workers | 8 workers |
|---|---|---|
| 50 | 2.7 s | 1.4 s |
| 100 | 6.3 s | 2.7 s |
| 200 | 19.7 s | 6.9 s |

- Scores were identical on all 19,900 Java pairs.
- On 12,720 pairs across five languages, 35 differed, by at most 0.0012. All 35 involve one file with a syntax error.
- Loading the engine took 12 to 15 seconds on the development laptop. The download is roughly 7 MB, compressed.
- Not tested: Firefox, Safari, slower laptops, projects with several files, memory use.

**Measured again with the finished engine code**, including matching lines, reasons and groups, on the 200 Java submissions with 4 workers:

| Browser | Loading | Comparing |
|---|---|---|
| Chromium | 2.1 s | 3.8 s |
| Firefox | 3.1 s | 5.6 s |

The whole site was also tried with 402 real Java, C and C++ submissions: 41 s in Chromium and 66 s in Firefox, loading included.

All 19,900 pairs had the same score and rank as the normal engine. The browser's processes used about 1.6 GB at most. The first test above was slower because the laptop was running at reduced speed, so expect anything between the two.

## Pages

### 1. Home
One sentence on what CodeDNA does, then two actions: **Try a sample class** and **Check a class**. Below them: saved classes, the privacy statement, and a link to the benchmarks. The engine starts loading in the background here.

### 2. New class

```
  Class name  [ Lab 4: sorting            ]
  Submissions [ drop a zip, folder or files ]
  Starter code (optional) [ drop files ]
  Submission times (optional) [ CSV: name, time ]

  Found 62 submissions
  ✓ asha_21051234     2 files   Java
  ✓ bilal_21051240    1 file    Python
  ! chitra_21051251   no supported files
                                [ Compare 61 submissions ]
```

**Grouping files into submissions** *(proposed)*
- If one folder wraps everything, look inside it.
- Each folder at that level is one submission; each loose file is one submission.
- A zip inside a student's folder is unpacked, one level deep.
- Build output, hidden files and dependency folders such as `node_modules` are left out. A folder at the submission level is always listed, even if it is called `bin`.
- Every submission is listed. One that can't be read says why, such as "is password-protected", and the others are still compared.
- Uploads with the same name stay apart, as `asha` and `asha (2)`.
- The teacher sees the result before anything runs, and can rename or remove a submission.

**Submission times** come only from the optional CSV *(proposed)*. File dates inside a zip are unreliable, so they are never used. Without a CSV, no timeline is shown.

**Bad input:** unreadable files, unknown languages and files over the engine's limits are listed with the reason. They never stop the rest of the class. Zips that unpack to more than 200 MB or 20,000 files are refused *(proposed)*.

### 3. Class results

```
  Lab 4: sorting     61 analysed · 1 skipped · 5 pairs to review
  [ To review 5 ] [ All pairs ] [ Groups ] [ Skipped 1 ]

  asha_21051234  ~  dev_21051266     score 0.81   stands out 0.52   Follow up
  bilal_21051240 ~  esha_21051270    score 0.64   stands out 0.41   Not looked at

  This list can miss copies, especially on short tasks.
  A pair that isn't listed has not been cleared.
```

- "To review" is the engine's `to_review()`. "All pairs" uses the engine's order, with search and filters.
- With fewer than 5 submissions there is no "stands out" value, and the page says why.
- If nothing is flagged, the page says that this does not mean nothing was copied.
- **Groups** shows linked submissions as a graph, plus the same information as a list for keyboard and screen-reader users. A slider sets the minimum score, starting at the engine's 0.5. The engine's estimated source of a group is **not** shown (decision 22).

### 4. Pair

```
  asha_21051234 (Java)            |  dev_21051266 (Python)
  12  for (int i = 0; ...) {   ■1 |  ■1   8  while i < n:
  13    total += a[i];         ■1 |  ■1   9      total = total + a[i]

  Why these two?
  · 3 matching regions cover 71% of ... and 64% of ...
  · Written in Java and Python, so compared by structure, not text.

  Your review: ( ) Looked at  (•) Follow up  ( ) No concern
  Notes: [ ask about the helper on line 30            ]   [ Report ]
```

- Choosing a region or a reason scrolls both sides to it. Regions are numbered as well as coloured, so colour is never the only cue.
- For a project, each line shows its own file name and line number.
- On narrow screens the two programs stack.
- Reasons are the engine's own text, which is already checked against the banned verdict words.
- The timeline states only the submission times. The engine's extra sentence, that no-effect code is "more typical of edited versions", is left out *(proposed)*: no benchmark supports it.

### 5. Report
A print layout for one pair: both programs with their matching regions, the reasons, the submission times if known, the engine version and date, and a plain statement of limits. The browser's own "Save as PDF" produces the file.
- Review notes are left out unless the teacher adds them.
- The teacher can replace either student's name with "Student A" or "Student B", for showing the report to one of them *(proposed)*.

### 6. Benchmarks
The main tables from `BENCHMARKS.md` with their limits, including that about half of the copies in tiny tasks are missed.

## Saving

- Classes, results, marks and notes are saved automatically in the browser's storage (IndexedDB).
- **Save to file** writes everything to one `.codedna` file; **Open file** restores it. The file holds student code, and the page says so.
- The site asks the browser to keep the data permanently. If the browser refuses, or the class has changed since its last backup, the page shows a reminder.
- Marks and notes are first written to the browser's immediate storage, so closing the tab right after typing loses nothing.
- If the same class is open in two tabs, each sees the other's marks. If both change one note, both texts are kept.
- If the browser has no room, the class still works in that tab, with a warning, a retry button and Save to file.
- **Delete class** asks for confirmation and removes everything in that browser.
- Anyone using the same browser profile can open saved classes. The page warns about shared computers.
- Saved classes record the engine version. An old class keeps its results until the teacher chooses to compare again.

## Privacy and safety

- Everything is served from the site's own address: no analytics, outside fonts or third-party scripts.
- A Content-Security-Policy limits connections to the site itself, so a mistake can't send code elsewhere.
- An automated test runs a full class and fails if any request carries submission data or goes to another address.
- Accounts are optional and keep only templates: see [ACCOUNTS.md](ACCOUNTS.md).
- Submitted code is parsed. Python programs are run only by the Code Tester, when the teacher asks, in a sealed area with no connections (see [SECURITY.md](SECURITY.md)). Code and output are displayed as plain text, never as HTML.
- File and student names are treated as hostile input as well.

## How it fits together

```
  Page (TypeScript, React)
    |-- reads zips, shows pages, saves classes
    |-- Worker pool, one per core up to 8
          |-- web-tree-sitter parsers  -> syntax tree
          |-- Python engine (Pyodide)  -> scores, reasons, groups
```

| Part | Job |
|---|---|
| `engine/codedna/parsing.py` | Can use the native parsers or the browser adapter; everything above it stays the same |
| `engine/codedna/batch.py` | Split into prepare, compare and finish steps, so browser workers reuse the engine's own ranking |
| `web/` | The website |
| `web/src/engine/` | The only code that talks to Python; the pages see plain data |

- **One source of truth:** scoring, ranking, grouping and explanations stay in Python. The website never recalculates them.
- **Hosting:** static files, with headers for the security policy. Vercel publishes `main` automatically at https://codedna-ochre.vercel.app. Engine files sit in a folder named after their content, so browsers can keep them between visits.
- **The first wait:** the engine loads in the background from the home page, with progress shown. The sample class ships with stored results, so it opens without the engine.
- **Sample class:** written for this project, so no real student's work is published. It mixes languages and includes honest look-alikes.

### When something goes wrong
| Problem | What happens |
|---|---|
| Browser too old, or the engine fails to load | A plain message; the sample class still works |
| A worker crashes or runs out of memory | Its work is retried once with fewer workers, then reported |
| More than 316 submissions (50,000 pairs) | Warn that it will be slow and that the faster index may skip weak matches |
| Teacher closes the tab while comparing | The browser asks first; the uploaded class is already saved |
| Storage is full | The class still works in that tab; the page says it is not saved and offers Save to file |
| One file crashes the engine | The class is compared again without it, and it is listed as skipped |

## Testing

- **Same scores:** one fixed set of files in all five languages is scored by the normal engine and in a browser. Files without syntax errors must match to within 1e-9.
- **Engine:** all 368 existing tests keep passing after the `parsing.py` and `batch.py` changes.
- **Pages:** unit tests for grouping files, CSV reading and save files.
- **Whole journey, in Chromium and Firefox:** zip, results, pair, mark, reload, report, save to file, delete, restore.
- **Wording:** every page is checked against the engine's banned verdict words, apart from explanations of what the tool does not claim.
- **Accessibility:** keyboard use, contrast, and screen-reader names on every page.

## Done when

1. The whole journey passes in Chromium and Firefox.
2. A class of 200 finishes within two minutes using 4 workers, after loading.
3. The sample class opens in under 2 seconds on a normal connection.
4. The privacy test passes.
5. README and `LEARN.md` describe the website.

## Order of work

1. Engine: browser parser adapter and the split batch, with the same-scores test.
2. New class and results pages.
3. Pair page, marks and saving.
4. Groups, report, sample class, home and benchmarks.
5. Accessibility, Firefox, privacy test, then publishing.

## Left to the builder
Visual style within the layouts above, component and graph libraries, and the save file's internal format, as long as it has a version number.
