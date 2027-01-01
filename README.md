# CodeDNA

**Cross-language code-similarity engine.** CodeDNA reduces a program to its language-neutral *DNA* — its structure, stripped of names, formatting and boilerplate — and compares two submissions by that, so it can find similar submissions even across different programming languages, and explain what matches.

> **Try it:** https://codedna-ochre.vercel.app — comparing runs in your browser and uploads no code.
>
> Scores are evidence for a person to review, not a verdict. Very short programs often look alike by chance: see [the benchmarks](docs/BENCHMARKS.md), including what doesn't work.

![A tour of CodeDNA: a name typed into a small program that is then written in Python while its DNA stays the same, a C++ program compared with its Python translation, a class heatmap, the graph of linked submissions, and the reasons for one pair](docs/img/demo.gif)

## Why another similarity tool

Tools like MOSS, JPlag and Dolos already do fingerprint- and token-based matching well. CodeDNA focuses on three things they do only partly:

- **Cross-language copying** — the same algorithm compares Python against Java against C, because everything is lowered to one neutral representation first.
- **Shared mistakes** — two programs giving the same rare *wrong* answer, found by running them on the same inputs (in the Python package, and on the website for Python).
- **Evidence, not accusations** — explanations are rule-based and checked against a list of banned verdict words. CodeDNA shows *what* matches and *how rare* it is; the human decides.

## How it works

Each program goes through one pipeline, so two files in different languages end up comparable:

```
source  →  syntax tree (tree-sitter)  →  language-neutral IR ("DNA")
        →  cleaned IR  →  token stream  →  similarity score + evidence
```

The "cleaned" step is what makes it hard to fool:

- **Loop forms are unified** — `while`, `for`, `do-while` and `for-each` all become one counting loop; a `switch` becomes an `if` chain. Rewriting a loop into another loop becomes invisible.
- **Helper functions are expanded** — splitting code into functions, or merging them back, no longer hides a match. Both versions are compared and the stronger match counts.
- **Dead / no-effect code is removed** (conservatively, so live code is never deleted).
- **Starter code is stripped** — by exact tokens, and by shape for large pieces, so renamed or translated starter code is removed too.

The score blends **0.50 reorder-proof structure + 0.35 fingerprints + 0.15 in-order tiling**, fitted on training data only. Matching message text or comments can raise it. In a class, pairs are ranked by how far they **stand out** from what their files usually score, because on short tasks honest answers look alike. Groups of related submissions ("rings") are surfaced for a whole class at once.

## Architecture

The same Python engine runs as a normal package and inside the browser, through Pyodide. Comparing needs no server. One small server function handles optional accounts: logging in, and starter-code templates a teacher chooses to keep ([ACCOUNTS.md](docs/ACCOUNTS.md)).

```mermaid
flowchart TB
    code["Submissions<br/>C, C++, C#, Java, JavaScript, TypeScript,<br/>Python, Go, PHP, Kotlin"]

    subgraph browser["The teacher's browser: nothing is uploaded"]
        direction TB
        site["Website<br/>React, TypeScript"]
        parse["Syntax trees<br/>tree-sitter"]
        subgraph workers["Engine: Python in a pool of web workers (Pyodide)"]
            direction TB
            ir["Neutral form<br/>loops unified, helpers expanded,<br/>dead and starter code removed"]
            tree["Subtree hashing<br/>0.50"]
            prints["Winnowed fingerprints<br/>0.35"]
            tiles["Greedy String Tiling<br/>0.15"]
            rank["Score, ranking against the class,<br/>groups, reasons"]
            ir --> tree & prints & tiles --> rank
        end
        sealed["Sealed frame<br/>runs programs,<br/>no network, no saved data"]
        store[("Saved classes<br/>IndexedDB")]
        site --> parse --> ir
        rank --> site
        site <--> sealed
        site <--> store
    end

    code --> site
    site --> report["Printable report"]
```

## Algorithms

Everything after parsing is written from scratch in this repository.

| Algorithm | What it does here | Time | Code |
|---|---|---|---|
| Rabin–Karp rolling hash and winnowing | Fingerprints of 12-token runs. Any shared run of 19 tokens is found | O(n) | [`fingerprint.py`](engine/codedna/fingerprint.py) |
| Greedy String Tiling | Finds the exact matching regions, longest first | O(n³) worst case, far less in practice thanks to hashing | [`tiling.py`](engine/codedna/tiling.py) |
| Subtree (Merkle-style) hashing | Matches structure even when statements are moved | O(n log n) | [`subtree.py`](engine/codedna/subtree.py) |
| Inverted index | Picks the pairs worth comparing in classes above 50,000 pairs | O(Σ df²) | [`batch.py`](engine/codedna/batch.py) |
| Union-find | Groups linked submissions | O(E α(N)) | [`rings.py`](engine/codedna/rings.py) |
| Topological order of the call graph | Expands helper functions, innermost first | O(size after expansion), capped | [`restructure.py`](engine/codedna/restructure.py) |

*n* = tokens or nodes in a program, *df* = submissions sharing a fingerprint, *E* = links, *N* = submissions.

## Results

| AUC (0.5 = guessing, 1.0 = perfect) | CodeDNA | JPlag | Dolos |
|---|---|---|---|
| Real contest code (ConPlag) | **0.958** | 0.928 | 0.908 |
| Translations vs unrelated programs, 5 languages (XLCoST) | **0.992** | 0.508 | 0.500 |
| Java/C++ copies vs same-task solutions, tiny programs | **0.735** | 0.500 | 0.500 |

JPlag and Dolos are built for one language at a time. Method, confidence intervals and limits: [BENCHMARKS.md](docs/BENCHMARKS.md).

## Website

Nine tools run inside the browser, so **comparing never sends student work anywhere**: seven for programs, and two for essays. Every tool works without an account:

| Tool | What it does |
|---|---|
| Similarity Check | Two programs, with the score, its parts and the reasons |
| Cross-Language Check | The same across two languages, with matching blocks linked |
| Batch Check | A whole class from a zip: a ranked review list, a heatmap, filters. 200 Java submissions take about 4 to 20 seconds |
| Copy Graph | Groups of linked submissions, and which came in earlier |
| Code Tester | Runs Python, JavaScript, TypeScript, Java, C and C++ programs on your tests, each in a sealed part of the browser, and lists pairs that share a rare wrong answer |
| Explain Match | Why a pair got its score, your marks and notes, and a printable report |
| Templates | Starter code to leave out of every comparison |
| Text Similarity | Two essays or reports, from Word, PDF or text files, and the passages they share. Batch Check takes a whole class of them |
| Writing Check | Spelling, grammar and readability of an English text |

Every class also has a **Marks** tab: marks from your tests, levels or numbers, comments to use again, and the filled marks file for Moodle or Canvas. Similarity never changes a mark. See [docs/GRADING.md](docs/GRADING.md).

**Find on GitHub** looks for up to three lines of a program in public code. It is the only thing that can send student work: it shows the exact lines and asks every time, and they go to GitHub, not to CodeDNA's server. See [docs/ONLINE_EXTRAS.md](docs/ONLINE_EXTRAS.md).

On its front page you can put your own name in a small program and see that its DNA stays the same, and compare two real programs. A sample class is ready to look at.

**Browsers:** the full browser tests run in Chrome, Edge, Firefox and WebKit, the engine behind Safari. Safari itself, on a Mac or an iPhone, has not been tried.

```bash
cd web
npm install
npm run build && npm run serve       # then open http://127.0.0.1:4817
```

More in [`web/README.md`](web/README.md), [`docs/TOOL_SUITE.md`](docs/TOOL_SUITE.md), [`docs/DESIGN.md`](docs/DESIGN.md) and [`docs/WEBSITE.md`](docs/WEBSITE.md).

## Tech stack

| Part | Built with |
|---|---|
| Engine | Python; tree-sitter for parsing only |
| Website | React 19, TypeScript, Vite, Framer Motion, CodeMirror 6, Cytoscape.js |
| In the browser | Pyodide (Python in WebAssembly), web-tree-sitter, web workers, IndexedDB |
| Tests | pytest, Hypothesis, Vitest, Playwright, axe |
| Hosting | Vercel, static files only |

## Languages

C · C++ · C# · Java · JavaScript · TypeScript · Python · Go · PHP · Kotlin (via `tree-sitter` grammars).

The accuracy for TypeScript, Go and Kotlin has not been measured yet: see [the benchmarks](docs/BENCHMARKS.md#c-and-php).

## Install

```bash
cd engine
python -m venv .venv
.venv/Scripts/python -m pip install -e ".[dev]"   # Windows; use .venv/bin/python elsewhere
```

## Usage

From the command line. It never runs the code it reads and never uses the network:

```bash
codedna compare a.py b.java
codedna class submissions/ --starter starter/ --csv results.csv
```

In `submissions/`, each folder or loose file is one submission. `--json` prints everything.

From Python, compare a whole batch of submissions (language auto-detected from the file name):

```python
from codedna import Submission, analyse_batch

result = analyse_batch([
    Submission("alice.py",  open("alice.py").read()),
    Submission("bob.java",  open("bob.java").read()),
    Submission("carol.c",   open("carol.c").read()),
])

for pair in result.to_review():    # similar, and unusual for this class
    print(f"{pair.a} vs {pair.b}: {pair.comparison.score:.2f}")
```

Large classes are compared on all CPU cores. On Windows and macOS, put the call under `if __name__ == "__main__":` in a script, or pass `workers=1`.

A submission can also be a project: `Submission("dave", {"Main.java": ..., "Util.java": ...})`.

Compare a single cross-language pair directly:

```python
from codedna import normalise, prepare, compare

a = prepare(normalise(src_python, "python"))
b = prepare(normalise(src_java,   "java"))     # different language, still comparable
print(compare(a, b).score)                     # 0.0 – 1.0
```

## Tests

```bash
cd engine
.venv/Scripts/python -m pytest       # unit + property (Hypothesis) tests

cd ../web
npm test                             # unit and page tests
npx playwright install chromium firefox webkit
npm run e2e                          # real browsers: scores, privacy, the sealed area, accessibility
```

## Project layout

```
engine/codedna/     the engine (parsing, lowering, similarity, direction, rings, explain)
engine/tests/       unit and property-based tests
web/                the website
bench/              benchmark against JPlag and Dolos
docs/               RESEARCH · BENCHMARKS · DECISIONS · SECURITY · WEBSITE · TOOL_SUITE · DESIGN · LEARN · DEMO_SCRIPT (.md)
```

## Design notes

Key decisions (full log in [`docs/DECISIONS.md`](docs/DECISIONS.md)):

- Cross-language is a strength, never a "first" or "only" claim.
- Estimating who came first did not beat reading the timestamps, so explanations state the timeline and evidence only.
- Independent solutions to the same problem are hard negatives, not copies.
- Files over 1 MB or 500 syntax levels deep (410 in a browser) are refused, to stay safe on hostile input.
