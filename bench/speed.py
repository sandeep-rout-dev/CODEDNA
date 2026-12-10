"""Time whole-class analysis on real student submissions (PROGpedia problem 34).

Usage: python bench/speed.py --data C:/Users/KIIT/codedna-bench-data

Each tool analyses the whole class (all pairs), as a teacher would run it. JPlag and Dolos
need a single language, so all three tools run on the same Java-only classes; CodeDNA
also runs on mixed Java and C/C++ classes. Times include parsing and process start-up.
"""

import argparse
import json
import sys
import time
from itertools import combinations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna import Submission, analyse_batch
from datasets import Pair, progpedia_class
from tools import Dolos, JPlag

PROBLEM = "00000034"


def all_pairs(items):
    return [Pair(a, b, 0, "all") for a, b in combinations(items, 2)]


def time_codedna(items):
    subs = [Submission(i.id.replace("/", "_") + i.path.suffix,
                       i.path.read_text(encoding="utf8", errors="replace"), i.language)
            for i in items]  # fmt: skip
    start = time.perf_counter()
    result = analyse_batch(subs)
    return time.perf_counter() - start, result.compared, result.total_pairs


def time_tool(tool, items):
    pairs = all_pairs(items)
    start = time.perf_counter()
    tool.score(pairs)
    return time.perf_counter() - start


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--out", default=str(Path(__file__).parent / "results" / "speed.json"))
    args = parser.parse_args()
    everyone = progpedia_class(args.data, PROBLEM)
    java = [i for i in everyone if i.language == "java"]
    jar = Path(args.data, "jplag", "jplag.jar")
    rows = []
    for n in (50, 100, 200):
        items = java[:n]
        seconds, compared, total = time_codedna(items)
        row = {"class": f"Java, {n}", "pairs": total, "CodeDNA": seconds,
               "CodeDNA compared": compared,
               "JPlag": time_tool(JPlag(jar), items),
               "Dolos": time_tool(Dolos(Path(args.data, "work")), items)}  # fmt: skip
        rows.append(row)
        print(row, flush=True)
    for n in (300, len(everyone)):
        seconds, compared, total = time_codedna(everyone[:n])
        row = {"class": f"Java + C/C++, {n}", "pairs": total, "CodeDNA": seconds,
               "CodeDNA compared": compared}  # fmt: skip
        rows.append(row)
        print(row, flush=True)
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(rows, indent=2))


if __name__ == "__main__":
    main()
