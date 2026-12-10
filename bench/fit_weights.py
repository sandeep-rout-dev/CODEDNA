"""Choose CodeDNA's signal weights on ConPlag's TRAINING pairs only.

Usage: python bench/fit_weights.py --data C:/Users/KIIT/codedna-bench-data

Every combination of weights in steps of 0.05 (summing to 1) is scored by AUC on the
training pairs of both ConPlag versions. Test pairs and every other dataset are never
read here, so the benchmark numbers stay honest.
"""

import argparse
import json
import sys
from itertools import product
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna.similarity import WEIGHTS
from datasets import conplag
from metrics import auc
from tools import CodeDNA

STEP = 0.05
TOLERANCE = 0.005  # weightings this close to the best training AUC count as equally good


def entropy(weights):
    import math

    return -sum(w * math.log(w) for w in weights.values() if w > 0)


def combine(signals, weights):
    used = {k: w for k, w in weights.items() if signals["applicable"][k]}
    total = sum(used.values())
    return sum(w * signals[k] for k, w in used.items()) / total if total else 0.0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    args = parser.parse_args()
    tool = CodeDNA()
    rows = []
    for version in (1, 2):
        for p in conplag(args.data, version):
            if p.split != "train":
                continue
            c = tool.comparison(p)
            signals = dict(c.signals)
            signals["applicable"] = {k: c.weights[k] > 0 for k in c.weights}
            rows.append((signals, p.label))
    names = list(WEIGHTS)
    steps = round(1 / STEP)
    results = []
    for parts in product(range(steps + 1), repeat=len(names) - 1):
        if sum(parts) > steps:
            continue
        weights = dict(zip(names, [*(x * STEP for x in parts), (steps - sum(parts)) * STEP]))
        scores = [(combine(s, weights), y) for s, y in rows]
        value = auc([v for v, y in scores if y], [v for v, y in scores if not y])
        results.append((value, weights))
    results.sort(key=lambda r: -r[0])
    current = auc([combine(s, WEIGHTS) for s, y in rows if y],
                  [combine(s, WEIGHTS) for s, y in rows if not y])  # fmt: skip
    print(f"training pairs: {len(rows)}; current weights {WEIGHTS} -> AUC {current:.4f}")
    for value, weights in results[:8]:
        print(f"  AUC {value:.4f}  {({k: round(v, 2) for k, v in weights.items()})}")
    best = results[0][0]
    near = [(v, w) for v, w in results if v >= best - TOLERANCE]
    chosen_auc, chosen = max(near, key=lambda r: entropy(r[1]))
    print(f"chosen (most balanced within {TOLERANCE} of the best): AUC {chosen_auc:.4f} "
          f"{({k: round(v, 2) for k, v in chosen.items()})}")  # fmt: skip
    single = {k: auc([s[k] for s, y in rows if y], [s[k] for s, y in rows if not y]) for k in names}
    print("each signal alone:", {k: round(v, 4) for k, v in single.items()})
    out = Path(__file__).parent / "results" / "weights.json"
    out.write_text(json.dumps({"current": current, "single": single, "chosen": chosen,
                               "chosen_auc": chosen_auc,
                               "top": [[v, w] for v, w in results[:20]]}, indent=2))


if __name__ == "__main__":
    main()
