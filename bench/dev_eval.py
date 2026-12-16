"""Development measurements. Reads ONLY data that engine choices may be based on:
ConPlag's training pairs, and IR-Plag / Java-C++ cases 1, 3, 5 and 7.

Cases 2, 4 and 6, ConPlag's test pairs and XLCoST are held out and never read here.
Usage: python bench/dev_eval.py --data <folder>
"""

import argparse
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna import compare, normalise, prepare
from datasets import conplag, cross_language, ir_plag
from metrics import auc

DEV_CASES = ("case-01", "case-03", "case-05", "case-07")


def is_dev(pair):
    return any(c in pair.a.group for c in DEV_CASES)


def dev_sets(data):
    return {
        "ConPlag train raw": [p for p in conplag(data, 1) if p.split == "train"],
        "ConPlag train clean": [p for p in conplag(data, 2) if p.split == "train"],
        "IR-Plag dev": [p for p in ir_plag(data) if is_dev(p)],
        "Java/C++ dev": [p for p in cross_language(data) if is_dev(p)],
    }


def comparisons(pairs, **options):
    ready = {}

    def get(item):
        if item.id not in ready:
            source = item.path.read_text(encoding="utf8", errors="replace")
            ready[item.id] = prepare(normalise(source, item.language, **options))
        return ready[item.id]

    return [compare(get(p.a), get(p.b)) for p in pairs]


def per_class_auc(pairs, scores):
    """Mean AUC within each assignment: a teacher only compares within one class."""
    groups = defaultdict(lambda: ([], []))
    for p, s in zip(pairs, scores):
        groups[p.a.group][1 - p.label].append(s)
    values = [auc(*g) for g in groups.values() if g[0] and g[1]]
    return sum(values) / len(values)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    args = parser.parse_args()
    for name, pairs in dev_sets(args.data).items():
        for label, options in (("default", {}), ("thorough", {"thorough": True})):
            found = comparisons(pairs, **options)
            line = [f"{name:20} {label:9}"]
            for signal in ("score", "tiling", "structure", "shapes", "fingerprints"):
                s = [c.score if signal == "score" else c.signals[signal] for c in found]
                value = (per_class_auc(pairs, s) if "dev" in name else
                         auc([x for x, p in zip(s, pairs) if p.label],
                             [x for x, p in zip(s, pairs) if not p.label]))  # fmt: skip
                line.append(f"{signal} {value:.3f}")
            print("  ".join(line), flush=True)


if __name__ == "__main__":
    main()
