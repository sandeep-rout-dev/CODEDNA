# CodeDNA

**Cross-language code-similarity engine.** CodeDNA reduces a program to its language-neutral *DNA* — its structure, stripped of names, formatting and boilerplate — and compares two submissions by that, so it can tell when one was copied from another even across different programming languages, and give evidence for *who copied whom*.

> **Status:** engine built and tested across C, C++, Java, JavaScript and Python. It reports a similarity score and plain-language evidence, not a verdict — score thresholds are deliberately left uncalibrated until the Phase 6 benchmark. See [`docs/`](docs/) for the research, decision log and learning notes.

## Why another similarity tool

Tools like MOSS, JPlag and Dolos already do fingerprint- and token-based matching well. CodeDNA focuses on three things they do only partly:

- **Cross-language copying** — the same algorithm compares Python against Java against C, because everything is lowered to one neutral representation first.
- **Direction with code evidence** — not just "these two match", but which one is likely the original, using timestamps *plus* structural evidence (e.g. leftover no-effect code), with an explicit confidence level rather than a bare guess.
- **Evidence, not accusations** — explanations are rule-based and checked against a list of banned verdict words. CodeDNA shows *what* matches and *how rare* it is; the human decides.

## How it works

Each program goes through one pipeline, so two files in different languages end up comparable:

```
source  →  syntax tree (tree-sitter)  →  language-neutral IR ("DNA")
        →  cleaned IR  →  token stream  →  similarity score + evidence
```

The "cleaned" step is what makes it hard to fool:

- **Loop forms are unified** — `while`, `for`, `do-while` and `for-each` all become one counting loop; a `switch` becomes an `if` chain. Rewriting a loop into another loop becomes invisible.
- **Dead / no-effect code is removed** (conservatively, so live code is never deleted).
- **Starter code is stripped** — matched on exact token runs, so shared boilerplate doesn't count against students.
- **Common patterns are down-weighted** — anything appearing in more than half of a class (needs ≥10 submissions) is treated as weak evidence.

The score blends three kinds of evidence: **0.45 in-order tiling + 0.45 reorder-proof structure + 0.10 fingerprints** (provisional until benchmarked). Groups of related submissions ("rings") are surfaced for a whole class at once.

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

for pair in result.pairs:          # highest score first
    print(f"{pair.a} vs {pair.b}: {pair.comparison.score:.2f}")
```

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
docs/               RESEARCH.md · DECISIONS.md · LEARN.md
```

## Design notes

Key decisions (full log in [`docs/DECISIONS.md`](docs/DECISIONS.md)):

- Cross-language is a strength, never a "first" or "only" claim.
- Direction must beat a timestamp-only baseline.
- Independent solutions to the same problem are hard negatives, not copies.
- Files over 1 MB or 500 syntax levels deep are refused, to stay safe on hostile input.
