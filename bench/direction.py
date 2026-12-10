"""How well does CodeDNA estimate which file came first? Uses pairs with a known original.

For every plagiarised pair we test two worlds: the original was submitted first (the
timestamp helps) and the copy was submitted first (the timestamp misleads). The
"earliest is original" baseline is right in the first world and wrong in the second.
Usage: python bench/direction.py --data C:/Users/KIIT/codedna-bench-data
"""

import argparse
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna.direction import Profile, estimate_direction
from datasets import cross_language, ir_plag
from tools import CodeDNA

EARLY, LATE = datetime(2026, 1, 1, 9), datetime(2026, 1, 1, 12)


def outcome(direction, original):
    if direction.source is None:
        return "undetermined"
    return "right" if direction.source == original else "wrong"


def evaluate(pairs, tool):
    worlds = {"no timestamps": Counter(), "original first": Counter(), "copy first": Counter()}
    by_level = {}
    for p in pairs:
        if not p.label:
            continue
        comparison = tool.comparison(p)
        a, b = tool._prepared(p.a), tool._prepared(p.b)
        if a is None or b is None:
            continue
        for world, (ta, tb) in {"no timestamps": (None, None), "original first": (EARLY, LATE),
                                "copy first": (LATE, EARLY)}.items():  # fmt: skip
            direction = estimate_direction(
                Profile(p.a.id, p.a.language, ta, a), Profile(p.b.id, p.b.language, tb, b),
                comparison,
            )
            result = outcome(direction, p.original)
            worlds[world][result] += 1
            if world == "no timestamps":
                by_level.setdefault(p.level, Counter())[result] += 1
    return worlds, by_level


def summary(counter):
    total = sum(counter.values())
    decided = counter["right"] + counter["wrong"]
    return {
        "pairs": total,
        "right": counter["right"],
        "wrong": counter["wrong"],
        "undetermined": counter["undetermined"],
        "accuracy_when_decided": counter["right"] / decided if decided else None,
        "decided_share": decided / total if total else 0,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--out", default=str(Path(__file__).parent / "results" / "direction.json"))
    args = parser.parse_args()
    tool, report = CodeDNA(), {}
    for name, pairs in (("IR-Plag", ir_plag(args.data)),
                        ("Cross-language", cross_language(args.data))):  # fmt: skip
        worlds, levels = evaluate(pairs, tool)
        report[name] = {
            "worlds": {w: summary(c) for w, c in worlds.items()},
            "no_timestamps_by_level": {k: summary(v) for k, v in sorted(levels.items())},
        }
        print(f"\n{name}")
        for world, s in report[name]["worlds"].items():
            acc = s["accuracy_when_decided"]
            print(f"  {world:15} right {s['right']:4} wrong {s['wrong']:4} undetermined "
                  f"{s['undetermined']:4}  accuracy when decided "
                  f"{'-' if acc is None else f'{acc:.2f}'}")  # fmt: skip
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
