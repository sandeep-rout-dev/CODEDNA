# Code Tester on the website: design (Phase 7)

**Status:** approved on 2026-12-18, including the items marked *(proposed)*. Built on the `code-tester` branch; see [CODE_TESTER_PLAN.md](CODE_TESTER_PLAN.md).

## Why

Reading code shows how a program is built. Running it shows what it does. The Code Tester gives a teacher two things:

1. **Less work:** every student's Python program is run on the same inputs, with a pass or fail for each.
2. **Stronger evidence:** two students giving the same *rare wrong* answer is far more surprising than two correct ones.

The engine can already compare answers, make inputs and find shared mistakes. The website can't use any of it yet.

## Goals

- Test a class without installing anything, for both kinds of assignment: **read input and print**, and **write a function**.
- Student programs can't reach the teacher's saved classes, notes, files or the internet.
- One bad program never stops the rest, and never changes another student's result.
- A shared rare mistake appears as a reason on the pair's page and report.

### Not in this release
- Running C, C++, Java or JavaScript. Those students are listed as "not run", never as failed.
- Extra packages such as numpy, and programs that need data files. They get a plain message.
- Grades, mark sheets or sending anything to students.
- Changing the similarity score or the review list.

### It has failed if
- A student's program can read or change anything outside its own run.
- A correct program is shown as wrong because of its input prompts or its spacing.
- The page presents a shared wrong answer as proof of copying.

## Approaches

Each student's program needs a Python of its own to run in. Starting one takes about 2 to 3 seconds.

| | A. New Python for every student | B. One Python shared by many students |
|---|---|---|
| Speed, 60 students with 4 running at once *(estimate)* | about 1 minute | a few seconds |
| Can one student's program affect another's result? | No | Yes: it can change Python itself for everyone after it |

**Chosen: A** *(proposed)*. A wrong result blamed on the wrong student costs far more than a minute's wait.

### The sealed area
Programs run in a hidden frame that the browser treats as a separate website, with all connections turned off. A trial in Chromium and Firefox showed:

- **Blocked:** web requests, reading the site's database, and starting more scripts. The test server received nothing.
- **Endless loops:** can be stopped from outside, and a fresh Python starts afterwards.

Running programs directly on the site's own page was rejected: they could read and delete saved classes.

## What the teacher sees

A **Tests** tab on each class:

```
 Tests for: (•) programs that read input and print   ( ) a function

 #  Input                    Expected answer (optional)
 1  5 / 10 20 30 40 50       30
 2  1 / 7                    7
 3  0                        (empty: use what most of the class gives)
 [ Add a test ]  [ Make inputs for me ]

 Allow small decimal differences [0.01]   Compare numbers only [ ]
                                                     [ Run tests ]

 32 run · 3 not run (Java) · 1 stopped

 Name     1    2    3    Passed
 asha     ✓    ✓    ✗    2 of 3     > shows the input, expected and own answer
 bilal    ✓    ✓    ✗    2 of 3
 dev      Stopped after 5 seconds

 Pairs that share a rare wrong answer
 asha and bilal    test 3: both gave "-1"; 2 of 32 did
```

**Write-a-function tests:** the teacher types a call, such as `average([10, 20, 30])`, and the expected value, `20`. There is no separate box for the function's name.

## Rules

**Running**
- Nothing runs until the teacher presses **Run tests**. **Stop** keeps the results so far *(proposed)*.
- Limits per input: 5 seconds (the teacher can set 1 to 30) and 64 KB of output *(proposed)*.
- The text inside `input("Enter n: ")` is not counted as output. Students word it differently, and it isn't an answer.
- Random numbers start from the same seed, so running the tests again gives the same result.
- With several Python files: `main.py`, or the only file that isn't imported by another. If that is unclear, the teacher picks it in the table.
- A function that returns nothing is judged by its first list after the call, such as an in-place sort. If it printed the answer instead of returning it, the page says so.
- If code outside the function fails, the function is still tested when it was defined.

**Judging**
- Spaces at line ends and empty last lines never matter.
- Without an expected answer, the one that more than half of the programs gave is used, and the page says so. This needs at least 5 programs that ran. With no majority, nothing is called wrong.
- **Compare numbers only** accepts `Average: 30` for `30` *(proposed)*.

**Shared mistakes**
- Only wrong answers count. Two correct programs are expected to agree.
- A pair is listed if at least one shared wrong answer was given by no more than a quarter of the programs that ran *(proposed)*. The list is ordered by how surprising the match is.
- The count is always shown ("2 of 32 did"), with a reminder that one misunderstanding can cause the same mistake.
- Functions get this check too. The engine must be extended for it.

**Saving**
- Tests and results are saved with the class and go into the backup file. Older backup files still open.
- Changing a test marks the results as out of date until the tests are run again.

## When something goes wrong

| Case | The teacher sees |
|---|---|
| Endless loop | "Stopped after 5 seconds"; later inputs for that student are not tried |
| Prints without end | "Printed too much"; the output is cut |
| Crash | Python's own error, such as `IndexError`, and the line number |
| Waits for more input than the test gives | "Asked for more input than the test has" |
| Uses numpy or a missing module | "Needs numpy, which isn't available here" |
| Function missing | "No function named average" |
| Takes too much memory | That program is stopped or named; the class continues |

## Privacy and safety

- Student code still never leaves the computer. It is now *run*, but only in the sealed area.
- Results that come back are treated as plain text with a checked shape and size, and shown as text only.
- A student could write a program that detects the test and fakes an answer. Tests show behaviour; they don't prove honesty.
- `SECURITY.md` and the website's wording change from "never runs submitted code" to say when and where it runs.

## Testing

- **Seal:** hostile programs try the network, the database, saved settings, other students' results, endless loops, endless output and memory. Run in Chromium and Firefox.
- **Same answers:** one set of programs gives the same results in the browser and in the engine's own runner.
- **Journey:** write tests, run, see a shared mistake, open the pair, print the report, reload, back up and restore.
- **Speed:** 60 short programs with 5 tests in under 2 minutes on the development laptop.
- Existing checks for wording, accessibility and privacy cover the new pages.

## Sample class

The sample class gets ready-made tests and results for its Python programs, including one shared rare mistake, so a recruiter sees the feature without waiting *(proposed)*.

## Left to the builder

Page layout details, how many programs run at once (at most 4 *(proposed)*, fewer on small computers), and file names.
