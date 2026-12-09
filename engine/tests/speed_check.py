"""Time batch analysis at class sizes 50, 100 and 300. Run: python tests/speed_check.py

Two synthetic classes, both honest about what they are:
- "distinct": real, unrelated Python files from the standard library (best case for
  the index: few pairs share anything).
- "same task": every submission solves one of three tasks, plus some unrelated code
  of its own (hard case: roughly a third of all pairs are candidates).
Real classes sit somewhere between the two. Benchmarks on real data come in Phase 6.
"""

import glob
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))
sys.path.insert(0, str(Path(__file__).parent))
from samples import SAMPLES

from codedna import Submission, analyse_batch

LIB = sorted(glob.glob(str(Path(sys.base_prefix) / "Lib" / "*.py")))


def chunk(rng, lines=120):
    text = Path(rng.choice(LIB)).read_text(encoding="utf8", errors="replace").splitlines()
    start = rng.randrange(max(1, len(text) - lines))
    # Start at a top-level line so the chunk parses mostly cleanly.
    while start < len(text) and text[start][:1] in (" ", "\t", ")", "]", "}"):
        start += 1
    return "\n".join(text[start : start + lines])


def distinct(n, rng):
    return [Submission(f"s{i}.py", chunk(rng)) for i in range(n)]


def same_task(n, rng):
    subs = []
    for i in range(n):
        task = rng.choice(list(SAMPLES))
        subs.append(Submission(f"s{i}.py", SAMPLES[task]["python"] + "\n" + chunk(rng, 60)))
    return subs


if __name__ == "__main__":
    rng = random.Random(7)
    print(f"{'class':10} {'n':>4} {'pairs':>6} {'compared':>9} {'seconds':>8}")
    for name, make in (("distinct", distinct), ("same task", same_task)):
        for n in (50, 100, 300):
            subs = make(n, rng)
            start = time.perf_counter()
            result = analyse_batch(subs)
            took = time.perf_counter() - start
            print(f"{name:10} {n:>4} {result.total_pairs:>6} {result.compared:>9} {took:>8.1f}")
