# CodeDNA

**Cross-language code-similarity engine.** CodeDNA reduces a program to its language-neutral *DNA* — its structure, stripped of names, formatting and boilerplate — and compares two submissions by that, so it can find similar submissions even across different programming languages, and explain what matches.

> **Try it:** https://codedna-ochre.vercel.app — everything runs in your browser; no code is uploaded.
>
> Scores are evidence for a person to review, not a verdict. Very short programs often look alike by chance: see [the benchmarks](docs/BENCHMARKS.md), including what doesn't work.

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

The score blends **0.50 reorder-proof structure + 0.35 fingerprints + 0.15 in-order tiling**, fitted on training data only. Matching message text or comments can add a little. In a class, pairs are ranked by how far they **stand out** from what their files usually score, because on short tasks honest answers look alike. Groups of related submissions ("rings") are surfaced for a whole class at once.

## Results

| AUC (0.5 = guessing, 1.0 = perfect) | CodeDNA | JPlag | Dolos |
|---|---|---|---|
| Real contest code (ConPlag) | **0.958** | 0.928 | 0.908 |
| Translations vs unrelated programs, 5 languages (XLCoST) | **0.992** | 0.508 | 0.500 |
| Java/C++ copies vs same-task solutions, tiny programs | **0.735** | 0.500 | 0.500 |

JPlag and Dolos are built for one language at a time. Method, confidence intervals and limits: [BENCHMARKS.md](docs/BENCHMARKS.md).

## Website

Seven tools share one engine, which runs inside the browser, so **student code never leaves the computer**:

| Tool | What it does |
|---|---|
| Similarity Check | Two programs, with the score, its parts and the reasons |
| Cross-Language Check | The same across two languages, with matching blocks linked |
| Batch Check | A whole class from a zip: a ranked review list, a heatmap, filters. 200 Java submissions take about 4 to 20 seconds |
| Copy Graph | Groups of linked submissions, and which came in earlier |
| Code Tester | Runs Python programs on your tests, each in a sealed part of the browser, and lists pairs that share a rare wrong answer |
| Explain Match | Why a pair was flagged, your marks and notes, and a printable report |
| Templates | Starter code to leave out of every comparison |

It opens with a sample class and a live demo.

```bash
cd web
npm install
npm run build && npm run serve       # then open http://127.0.0.1:4817
```

More in [`web/README.md`](web/README.md), [`docs/TOOL_SUITE.md`](docs/TOOL_SUITE.md) and [`docs/WEBSITE.md`](docs/WEBSITE.md).

## Languages

C · C++ · Java · JavaScript · Python (via `tree-sitter` grammars).

## Install

```bash
cd engine
python -m venv .venv
.venv/Scripts/python -m pip install -e ".[dev]"   # Windows; use .venv/bin/python elsewhere
```

## Usage

Compare a whole batch of submissions (language auto-detected from the file name):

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
```

## Project layout

```
engine/codedna/     the engine (parsing, lowering, similarity, direction, rings, explain)
engine/tests/       unit and property-based tests
web/                the website
bench/              benchmark against JPlag and Dolos
docs/               RESEARCH · BENCHMARKS · DECISIONS · SECURITY · WEBSITE · TOOL_SUITE · LEARN (.md)
```

## Design notes

Key decisions (full log in [`docs/DECISIONS.md`](docs/DECISIONS.md)):

- Cross-language is a strength, never a "first" or "only" claim.
- Estimating who came first did not beat reading the timestamps, so explanations state the timeline and evidence only.
- Independent solutions to the same problem are hard negatives, not copies.
- Files over 1 MB or 500 syntax levels deep (410 in a browser) are refused, to stay safe on hostile input.
