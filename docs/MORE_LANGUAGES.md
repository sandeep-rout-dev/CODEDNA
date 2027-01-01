# Running more languages in the Code Tester (design)

**Status:** approved on 2026-12-31. JavaScript and TypeScript are live since that
day, and C and C++ since 2027-01-01. Java was tried again on that day and is built. What turned out differently is at the end. Written 2026-12-31. How Python is run today is in
[CODE_TESTER.md](CODE_TESTER.md); its seal and its rules stay.

## Why

CodeDNA compares ten languages and runs one. A teacher whose class writes C or JavaScript gets no test
results, no marks from tests and no shared wrong answers. The last of these gets stronger with more languages:
a rare wrong answer that is the same in a C++ program and in its Python translation is good evidence.

## What was tried first

Small programs like those of students, in Node, and in Chrome and WebKit under rules as strict as the sealed area's.

| Language | Runner | Result | First download |
|---|---|---|---|
| **JavaScript** | QuickJS, MIT | Works. Endless loops and too much recursion are stopped. The program can't see the page or the network | about 0.5 MB |
| **TypeScript** | The same, after Sucrase, MIT, takes the types away | Works, enums too. Types are not checked | a little more |
| **C** | Clang in the browser, Apache 2 | Works. 0.1 to 0.3 seconds for each program after the first | **about 21 MB**, shared by C and C++ |
| **C++** | The same | Works, with vectors, maps, classes and `bits/stdc++.h`. **3 to 9 seconds for each program.** A program that throws an exception can't be run further | the same 21 MB |
| **Java** | TeaVM's compiler | **Not good enough.** Its library lacks `Scanner`, `getMessage()` and `System.exit()`, so right programs would fail | about 4 MB |

## Goals

- JavaScript, TypeScript, C and C++ run beside Python, on the same tests, in one class.
- Student code still never leaves the computer, and still can't reach anything outside its own run.
- What CodeDNA can't run is never shown as a student's mistake.
- Nobody downloads a compiler who doesn't need it.

### Not in this release
- **Java.** See "Later".
- C#, Go, PHP and Kotlin.
- Packages (`npm`, Boost), web pages, drawing, files on disk, threads.
- Tests of a single function in C and C++. They need a program around them that depends on every type.

## It has failed if

- A right program is shown as wrong because our runner lacks something.
- A Python result that a class has today changes.
- A student's program gets out of the sealed area, or changes another student's result.

## What the teacher sees

The Tests tab stays as it is. New are:

```
 This class has 18 C++, 9 Python and 3 Java programs.
 The C++ compiler is about 21 MB. It is downloaded once, when you press Run tests.
                                                                    [ Run tests ]

 27 run · 3 not run (Java can't be run here yet)

 Name     Language   1    2    3    Passed
 asha     C++        ✓    ✓    ✗    2 of 3
 bilal    Python     ✓    ✓    ✗    2 of 3       tests 3: the same rare answer as asha
 chitra   C++        Did not compile: line 12, expected ';'
 dev      C++        Uses an exception, which can't be run here
```

- **Did not compile** is new, with the compiler's first message and its line. It counts as not passed, because the
  program doesn't work, but the row says why.
- **Uses an exception** and **needs a package** mean that *we* can't go on. They count as neither right nor wrong,
  and give an empty mark instead of 0.
- With several languages in one class, the page suggests **Compare numbers only**: `30` and `30.000000` are the same
  answer, printed by different languages.
- The two-program Code Tester gets the same languages.

## Rules for each language

| | JavaScript, TypeScript | C, C++ |
|---|---|---|
| Input | `readline`, `prompt()`, `process.stdin` events, `fs.readFileSync(0)` or `"/dev/stdin"` | normal input |
| Several files | `require` and `import` between the student's own files | All `.c` or `.cpp` files together |
| Where it starts | As for Python: `main` or `index`, the only file, or the teacher picks | The file with `main` |
| Tests of a function | Yes: `average([10, 20, 30])` | No, and the page says so |
| Random numbers | The same seed each time | The same seed each time |
| A crash | The error's name and line | "Stopped by a wrong memory access" and the like, without a line |

- **Limits stay:** 5 seconds for each test (1 to 30), 64 KB of output, and a limit on memory. Compiling has a limit of
  its own, 60 seconds, and never counts against the student.
- JavaScript in QuickJS is slower than in a browser: counting the primes below two million took about 0.8 seconds.
- **C and C++ hide some mistakes.** A program that reads past the end of a list may still print something, as it may
  on any computer. The help text says so.

## How it is built

```
 the page ── files ──> sealed area 1: the compiler ── a compiled program (bytes) ──> the page
 the page ── bytes ──> sealed area 2: new for every student ── output, checked ──> the page
```

- **Every student's program still runs in a sealed area of its own.** The compiler only reads the programs and doesn't run
  them, so one compiler can serve many students. That saves its long start each time.
- The page never runs the compiled bytes. It only hands them on.
- `seal.ts` learns to start one of three runners. Time is still measured outside, and everything that comes out is
  still checked and copied. The Python runner's file isn't changed.
- Exceptions: our own small addition to each C++ program ends it with a mark when one is thrown, so that the page can
  tell this from a crash.
- Runners come from fixed versions in npm when the site is built, like Python today, with their licences on the
  "Software used" page. The security policy doesn't change.

### Approaches considered

| | Trade-off | Outcome |
|---|---|---|
| **A. Compilers in the browser** | Private and free; a 21 MB download for C and C++, and slower than a normal computer | **Recommended** |
| B. A server that compiles and runs | All languages, fast, small download. But student code leaves the computer, and running strangers' programs on a server costs money and needs constant care | Not chosen |
| C. JavaScript directly in the browser's own engine | Faster, but it can't stop endless recursion cleanly, and it looks different in each browser | Not chosen |

## What it costs

Nothing for each run. A first C or C++ run moves about 21 MB, so the free plan's monthly traffic, 100 GB by Vercel's
description, is enough for roughly 4,000 such first runs. The browser keeps the files afterwards.
*To check while building:* that Vercel sends these large files compressed. If not, we compress them ourselves.

## Checks before it goes live

- **Right programs stay right:** at least 100 programs for each language from the public XLCoST set, run here and with a
  normal compiler or Node on this computer. Every difference is explained or fixed.
- **Hostile programs** in every language: network, storage, the page, endless loops, output, memory and compile time.
- **Python:** the results of all existing test programs are the same as before.
- Mixed classes, marks from tests, backup files from before, reports, three themes, narrow windows, keyboard.
- 60 C++ programs with 5 tests in under 3 minutes on this laptop *(estimate: 1 to 2)*.
- Chrome, Edge and WebKit. A phone may have too little memory for the C++ compiler; then the page must say so.

## Java, after a second trial

The first trial failed because of old ready-made files. Built from its newest source, TeaVM has nearly the whole library
that courses use. We added `Scanner` and keyboard input, and corrected what differed from real Java. How it is built and
what is changed is in [web/java/README.md](../web/java/README.md).

| Compared with real Java 25 (`bench/java.mjs`) | Result |
|---|---|
| 304 public programs that real Java compiles and runs | All the same |
| 49 demanding programs of our own, 23,296 lines | 24 lines differ, nearly all in the last digit of `sin`, `exp`, `pow` and others |
| Chrome and WebKit | The same as each other |

- The download is about **5 MB**, and compiling takes 0.3 to 0.6 seconds. 60 programs with 5 tests took 29 seconds.
- **What is missing is never called a mistake.** A list made from real Java says which packages, classes and methods the
  library lacks, such as thread pools, locks and Swing. A program that needs one "can't be run here".
- **Java's own text for some errors** differs between versions or is long, for example for `null`. A program that prints
  such a text isn't judged.
- Sleeping takes no time: the clock jumps. Threads that wait for each other for ever are said to.
- Still different: storing the wrong type in an array isn't noticed, capitals of `ß`, and numbers written as `0x1p3`.
- A file may have another name than its public class, because an upload often changes names.

## Order of work

1. JavaScript and TypeScript, then approval to publish
2. C and C++, then approval to publish
3. A trial for Java, with its own answer: yes, and then built

## What turned out differently

- The compiler's download is **about 25 MB**, not 21: browsers can unpack gzip everywhere, but not the tighter format
  that the first number came from. It comes in seven pieces, so a broken download costs one of them.
- Programs are compiled **without optimising**, as most people compile. Optimising removed divisions by zero and
  endless loops, and with them the student's mistake.
- What common courses use also works: `conio.h` with `getch()` and `clrscr()`, `gets()`, `system("pause")`, `void main()`
  in C, a forgotten `#include`, and three things that only GCC takes in C++.
- **`long` has 32 bits here**, as on Windows. On Linux and Macs it has 64. A wrong answer of a program that uses `long`
  says so.
- Questions such as "Enter n:" can't be told from answers in C and C++, so they count as output.
- Compared with gcc and g++ 6.3 on public programs: of 50 in C, 41 print the same, 8 don't compile in either, and 1
  compiles only here. Of 200 in C++, 156 print the same, 37 don't compile and 2 crash in both. 3 differ because they read
  values that were never set, and 2 compile only with g++.
