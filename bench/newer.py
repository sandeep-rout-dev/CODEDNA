"""C# and PHP on XLCoST's test pairs: the only public translations found for a newer language.

Run once, after the language rules were finished; no rule was changed because of it.
Usage: python bench/newer.py --data <folder>
"""

import argparse
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna import SourceError, compare, normalise, prepare
from datasets import XLCOST_NEWER, xlcost
from metrics import auc


def measure(job):
    """[(label, score, both files read without a syntax error)] for one pair of languages."""
    data, name = job
    ready = {}

    def get(item):
        if item.id not in ready:
            try:
                program = normalise(item.path.read_text(encoding="utf8"), item.language)
                ready[item.id] = (prepare(program), not program.has_errors)
            except SourceError:
                ready[item.id] = (None, False)
        return ready[item.id]

    out = []
    for pair in xlcost(data, names=[name]):
        (a, clean_a), (b, clean_b) = get(pair.a), get(pair.b)
        score = compare(a, b).score if a and b else 0.0
        out.append((pair.label, score, clean_a and clean_b))
    return name, out


def summary(rows, threshold):
    copies = [s for label, s, _ in rows if label]
    others = [s for label, s, _ in rows if not label]
    return {"pairs": len(rows), "copies": len(copies), "auc": auc(copies, others),
            "caught": sum(s >= threshold for s in copies),
            "flagged": sum(s >= threshold for s in others),
            "read without errors": sum(clean for *_, clean in rows)}  # fmt: skip


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--threshold", type=float, required=True, help="CodeDNA's, from run.py")
    args = parser.parse_args()
    with ProcessPoolExecutor(6) as pool:
        found = dict(pool.map(measure, [(args.data, name) for name in XLCOST_NEWER]))
    report = {name: summary(rows, args.threshold) for name, rows in found.items()}
    for language in ("C#", "PHP"):
        rows = [r for name, part in found.items() if language in name.split("-") for r in part]
        report[f"all with {language}"] = summary(rows, args.threshold)
    report["all"] = summary([r for part in found.values() for r in part], args.threshold)
    for name, r in report.items():
        print(f"{name:16} pairs {r['pairs']:5}  AUC {r['auc']:.3f}  caught {r['caught']}/{r['copies']}"
              f"  unrelated flagged {r['flagged']}/{r['pairs'] - r['copies']}"
              f"  read cleanly {r['read without errors']}")  # fmt: skip
    Path(__file__).parent.joinpath("results", "newer.json").write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
