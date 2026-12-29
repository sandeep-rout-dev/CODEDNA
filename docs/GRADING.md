# Step 3: grading tools (design)

**Status:** approved and built on 2026-12-30. Differences from this design are listed at the end. No file has
been imported into a real Moodle or Canvas yet, and the page says so. The whole plan is in
[ALL_IN_ONE.md](ALL_IN_ONE.md).

## Why

After looking at a class in CodeDNA, a teacher still has to work out marks, write the same comments again
and again, and type everything into Moodle or Canvas. CodeDNA already knows the students, their files and
what their programs did on the tests.

## Goals

- A mark for every student, made of parts that the teacher chooses.
- Test results fill in their part by themselves.
- Comments are written once and used again.
- The marks go to Moodle and Canvas as files, without typing.
- **Nothing leaves the browser.** The teacher carries the file over.

## Not in step 3

- Signing in to Moodle or Canvas, or sending marks to them directly. That needs the school's permission,
  a server, and students' data on it.
- Marks made by an AI.
- Students seeing their marks here, handing in here, or several teachers marking one class together.
- Running languages other than Python for the test part.

## It has failed if

- **A similarity score changes a mark.** A likeness is a reason to look, not a fault. Similarity is never a
  part of a mark, and no button takes marks off for it.
- A mark lands on the wrong student. A row that isn't certain is shown, never guessed.
- A student whose program couldn't be run gets 0 for it without the teacher having seen it.
- A teacher's typed mark is replaced by a new test run without being asked.
- Marks are lost when the tab closes, or are missing from the class's backup file.

## What the teacher sees

A new tab, **Marks**, on every class of programs or essays.

### 1. The parts of the mark

```
  Out of 20                                  [ Use the parts of another class v ]

  Part              Out of   How
  Tests               10     From your tests: 8 tests    [ Points per test ]
  Style                5     Levels: Good 5 · Fair 3 · Poor 1
  Explanation          5     I type a number
  [ + Add a part ]           Total 20
```

- A part is one of three kinds: **from your tests**, **levels** with a name and points, or **a number**.
- Without points per test, every test counts the same.
- A class of essays has no part from tests.

### 2. Marking

```
  asha            12 of 30 marked                       [ < ] [ > ]
  Tests         8 / 10   6 of 8 passed        from the run on 29 December
  Style         ( ) Good 5   (•) Fair 3   ( ) Poor 1
  Explanation   [ 4 ] / 5
  Comment       [ Well thought out. Test 7 fails when the list is empty.      ]
                + Saved comments: [Empty input] [Name your variables] [ Save this one ]
  Total         15 / 20
                                      main.py is shown beside this, to read
```

- Beside the form is the student's work, in the view that pairs already use.
- A table shows the whole class: every part, the total, and who isn't finished.
- Everything can be done by keyboard, and is saved as it is typed.

### 3. Taking the marks away

```
  [ Moodle ]  [ Canvas ]  [ Spreadsheet ]

  Moodle: add the grading worksheet that you downloaded from the assignment.
  28 of 30 students found.  2 to choose: "R. Das"  [ Rohan Das v ]
  3 students have no complete mark. Their rows stay as they were.
                                             [ Download the filled worksheet ]
```

## How marks work

- **From tests:** points of the passed tests, scaled to the part. A test without an expected answer isn't
  counted. The part says from which run it came.
- **Not run** (another language, no main file, stopped by the teacher): the part stays empty and says why.
  The teacher types a number, or leaves it.
- **Typed over:** a number that the teacher typed over a test result stays, and says "typed by you". After a
  new run, the page offers the new results; it never puts them in by itself.
- **Complete** means that every part has a value. Only complete marks are exported.
- Halves and quarters are allowed. Totals are added exactly and shown with at most two decimals.
- Deleting a part, or changing how much it is worth, asks first if marks were already given.

## The files for Moodle and Canvas

Both formats were read in the systems' own source code on 30 December 2026, because a file that is
nearly right gives marks to nobody.

| | Moodle: offline grading worksheet | Canvas: gradebook file |
|---|---|---|
| Where it comes from | Assignment, *Download grading worksheet* (must be switched on in its settings) | Gradebook, *Export* |
| Finds the student by | `Identifier` ("Participant 12345") | `ID` |
| What CodeDNA fills in | `Grade` and `Feedback comments` | The column of one assignment, chosen by the teacher |
| Comments | Yes | **No: Canvas doesn't import them.** They can be copied, or taken as a spreadsheet |
| Everything else | Left exactly as it was | Left exactly as it was |

**CodeDNA fills in the file that the teacher downloaded, and never makes one up.** The numbers in it that
name each student can't be guessed, and Moodle also compares dates in it to protect newer marks.

**Finding each student.** Both systems put the student's number into the names of the submissions that a
teacher downloads: Moodle as `Asha Das_12345_assignsubmission_file`, Canvas inside the file's name. If the
number is there, the match is certain. Otherwise CodeDNA looks for exactly the same name. Everything else
is asked, and two students are never given one row.

**A Canvas download is read better at the same time.** It holds loose files, such as
`dasasha_12345_67890_main.py`. Today Batch Check takes each loose file for one student, so somebody who
handed in two files is two students there. Files with the same name and number at the start will be one
student. The teacher sees the result before anything is compared, as now.

**Other rules**
- If the maximum in the worksheet differs from the total here, the page says so and offers to convert.
- Moodle's column names are translated with its language. If they aren't found, the teacher picks them.
- Comments and names are made safe for spreadsheets only in CodeDNA's own spreadsheet. In a file for Moodle
  or Canvas an added `'` would become part of the comment, so text there is written as it is.

## How it is built

### Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. A Marks tab, kept with the class in the browser** | Works with everything that is there, private, no server | **Recommended** |
| B. A tenth tool with its own list of students | Marks away from the work and the tests they are about | Not chosen |
| C. Signing in to Moodle and Canvas | No files to carry, but a server would hold students' marks | Not chosen |

- Marks, parts and comments are saved apart from the students' work, like tests today, so that typing never
  rewrites a class. The class's backup file holds them too, and older files still open.
- Saved comments belong to the browser, not to one class. They are never put into an account.
- Everything runs in the page; the Python engine isn't needed for it.

## Checks before it goes live

- Sums: halves, quarters, changed parts, tests without answers, students who weren't run.
- Typed marks survive a new test run, a reload, a second tab, a full browser and a backup.
- Files: real worksheets from Moodle and Canvas, with commas, quotes, line breaks, other separators,
  Hindi names, two students of one name, extra rows and missing ones. Every cell that CodeDNA doesn't fill
  is the same before and after.
- **One real import** into Moodle's public demo site, and into a free Canvas teacher account, if the user
  makes the account. Until then the page says "not tried in a real Canvas yet".
- Nothing is sent anywhere; three themes; narrow windows; keyboard; the wording test.

## Order of work

1. Parts of the mark, marking, and saving
2. Marks from tests
3. Saved comments
4. Spreadsheet, then Moodle, then Canvas
5. Full check, then approval to publish

## What turned out differently

- **Changing what a part is worth** shows how many students it affects, instead of asking first. Nothing is
  lost by it: typed numbers stay as they were, and count as at most the new worth. Removing a part or a level asks.
- **Moodle passes over a mark of 0** in the worksheet: its code treats 0 as "no mark". The page names those
  students, so that the teacher types the 0 into Moodle.
- **Moodle keeps comments as HTML**, so `<`, `>` and `&` are written in HTML's way, and line breaks as `<br>`.
- **The real import is still open.** Both systems need somebody to log in, which only the user can do.
