"""The teacher's question: one copied pair is hidden in an honest class. Is it found?

For every copy in IR-Plag (or its Java/C++ version) a class is formed from the original, the
independent solutions of the same task, and that one copy: about 17 files and 136 pairs.
Reported: how often the copied pair ranks first or in the top 3 and 5, and how many of the
honest pairs the engine's review rule picks out. "score" uses the score alone; "standout"
also asks how unusual the pair is for its class, exactly as codedna.batch does.

Usage: python bench/hidden_copy.py --data <folder> --cases dev|test|all
"""

import argparse
import json
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path
from statistics import median

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna.batch import REVIEW_SCORE, REVIEW_STANDOUT
from datasets import Pair, cross_language, ir_plag
from dev_eval import is_dev
from tools import CodeDNA, Dolos, JPlag


def classes(pairs):
    """{case: (original, [independent solutions], [(copy, level)])}"""
    found = defaultdict(lambda: [None, [], []])
    for p in pairs:
        entry = found[p.a.group]
        entry[0] = p.a
        if p.label:
            entry[2].append((p.b, p.level))
        elif "/non-plagiarized/15/" not in p.b.id:
            # The maintainers report that independent solutions 13 and 15 look copied from
            # each other, and suggest excluding one of them.
            entry[1].append(p.b)
    return found


def needed_pairs(found):
    """Every pair that occurs in some class, each once."""
    out = []
    for original, honest, copies in found.values():
        base = [original, *honest]
        out += [Pair(x, y, 0, "all") for x, y in combinations(base, 2)]
        out += [Pair(x, c, int(x is original), "all") for c, _ in copies for x in base]
    return out


def trials(found, scores):
    """One (level, {frozenset pair: score}, copied pair) per hidden copy."""
    def score(x, y):
        return scores.get((x.id, y.id), scores.get((y.id, x.id), 0.0))

    for case, (original, honest, copies) in sorted(found.items()):
        base = [original, *honest]
        fixed = {frozenset((x.id, y.id)): score(x, y) for x, y in combinations(base, 2)}
        for copy, level in copies:
            table = fixed | {frozenset((x.id, copy.id)): score(x, copy) for x in base}
            yield case, level, table, frozenset((original.id, copy.id))


def standout(table):
    """How far each pair's score rises above what its two files usually score."""
    by_file = defaultdict(list)
    for pair, s in table.items():
        for name in pair:
            by_file[name].append(s)
    usual = {name: sum(v) / len(v) for name, v in by_file.items()}  # as in codedna.batch
    return {pair: s - max(usual[n] for n in pair) for pair, s in table.items()}


def rank(table, pair):
    """1 is best; ties share their average position."""
    s = table[pair]
    above = sum(v > s for v in table.values())
    tied = sum(v == s for v in table.values()) - 1
    return 1 + above + tied / 2


def summary(found, scores, transform=lambda t: t):
    ranks = [(level, rank(transform(t), pair)) for _, level, t, pair in trials(found, scores)]
    row = {f"top {k}": sum(r <= k for _, r in ranks) / len(ranks) for k in (1, 3, 5)}
    row["median rank"] = median(r for _, r in ranks)
    found_count = honest_flagged = honest_total = 0
    for _, _, t, pair in trials(found, scores):
        above = standout(t)
        flagged = {k for k in t if t[k] >= REVIEW_SCORE and (
            transform is not standout or above[k] >= REVIEW_STANDOUT)}  # fmt: skip
        found_count += pair in flagged
        honest_flagged += len(flagged - {pair})
        honest_total += len(t) - 1
    row["copies flagged"] = found_count / len(ranks)
    row["honest pairs flagged"] = honest_flagged / honest_total
    levels = defaultdict(list)
    for level, r in ranks:
        levels[level].append(r <= 3)
    row["top 3 by level"] = {k: round(sum(v) / len(v), 2) for k, v in sorted(levels.items())}
    return row


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--cases", default="dev", choices=["dev", "test", "all"])
    parser.add_argument("--tools", default="codedna")
    parser.add_argument("--out")
    args = parser.parse_args()
    jar = Path(args.data, "jplag", "jplag.jar")
    make = {"codedna": CodeDNA, "jplag": lambda: JPlag(jar),
            "dolos": lambda: Dolos(Path(args.data, "work"))}  # fmt: skip
    report = {}
    for name, pairs in (("IR-Plag", ir_plag(args.data)), ("Java/C++", cross_language(args.data))):
        if args.cases != "all":
            pairs = [p for p in pairs if is_dev(p) == (args.cases == "dev")]
        found = classes(pairs)
        for key in args.tools.split(","):
            tool = make[key]()
            scores = tool.score(needed_pairs(found))
            for label, transform in (("score", lambda t: t), ("standout", standout)):
                row = summary(found, scores, transform)
                report[f"{name} | {tool.name} | {label}"] = row
                print(f"{name:9} {tool.name:8} {label:9} {row}", flush=True)
    if args.out:
        Path(args.out).write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
