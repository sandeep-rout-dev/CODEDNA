"""Paired bootstrap: is CodeDNA's AUC lead over another tool more than luck?

Usage: python bench/confidence.py results.json [more results.json ...]

Pairs are resampled with replacement 2,000 times; both tools are scored on the same
resample each time, and the 2.5th and 97.5th percentiles of the AUC difference give a
95% confidence interval. If the interval excludes 0, the lead is unlikely to be chance.
"""

import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from metrics import auc

ROUNDS = 2000


def auc_of(rows):
    return auc([s for *_, y, s in rows if y], [s for *_, y, s in rows if not y])


def interval(ours, theirs, seed=0):
    keyed = {(a, b): (y, s) for a, b, y, s in theirs}
    joined = [(row, keyed[row[0], row[1]]) for row in ours if (row[0], row[1]) in keyed]
    rng = random.Random(seed)
    diffs = []
    for _ in range(ROUNDS):
        sample = [joined[rng.randrange(len(joined))] for _ in joined]
        diffs.append(auc_of([x for x, _ in sample])
                     - auc_of([(None, None, y, s) for _, (y, s) in sample]))  # fmt: skip
    diffs.sort()
    point = auc_of([x for x, _ in joined]) - auc_of([(None, None, y, s) for _, (y, s) in joined])
    return point, diffs[int(0.025 * ROUNDS)], diffs[int(0.975 * ROUNDS) - 1]


def main():
    tools = {}
    for path in sys.argv[1:]:
        for name, data in json.loads(Path(path).read_text()).get("tools", {}).items():
            tools[name] = data["scores"]
    ours = tools.pop("CodeDNA")
    report = {}
    for dataset, rows in ours.items():
        for name, theirs in tools.items():
            point, low, high = interval(rows, theirs[dataset])
            report.setdefault(dataset, {})[name] = {"difference": point, "low": low, "high": high}
            print(f"{dataset:28} vs {name:36} AUC difference {point:+.3f} "
                  f"(95% CI {low:+.3f} to {high:+.3f})")  # fmt: skip
    out = Path(sys.argv[1]).parent / "confidence.json"
    out.write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
