"""Run the benchmark. Usage: python bench/run.py --data C:/Users/KIIT/codedna-bench-data

Thresholds are chosen on ConPlag's training pairs only; everything else is reported on
pairs the threshold never saw. Results go to bench/results/results.json.
"""

import argparse
import json
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from datasets import conplag, cross_language, ir_plag, xlcost
from metrics import auc, average_precision, best_threshold, prf
from tools import CodeDNA, Dolos, JPlag


def evaluate(scores, pairs, threshold):
    s = [scores[p.a.id, p.b.id] for p in pairs]
    y = [p.label for p in pairs]
    precision, recall, f1 = prf(s, y, threshold)
    return {
        "pairs": len(pairs),
        "positives": sum(y),
        "auc": auc([v for v, label in zip(s, y) if label], [v for v, label in zip(s, y) if not label]),
        "average_precision": average_precision(s, y),
        "precision": precision,
        "recall": recall,
        "f1": f1,
    }


def score_with_cache(tool, dataset, pairs, folder):
    """Competitor scores are saved per dataset, so an interrupted run can resume.

    CodeDNA is never cached: its scores must always come from the current engine.
    """
    if isinstance(tool, CodeDNA):
        return tool.score(pairs)
    safe = "".join(c if c.isalnum() else "_" for c in f"{tool.name} {dataset}")
    path = folder / f"{safe}.json"
    if path.exists():
        saved = {(a, b): s for a, b, s in json.loads(path.read_text())}
        if all((p.a.id, p.b.id) in saved for p in pairs):
            return saved
    for attempt in (1, 2, 3):
        try:
            scores = tool.score(pairs)
            break
        except subprocess.TimeoutExpired:  # e.g. the computer slept
            print(f"   {tool.name}: {dataset} timed out, retrying ({attempt}/3)", flush=True)
    else:
        raise RuntimeError(f"{tool.name} timed out three times on {dataset}")
    folder.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps([[a, b, v] for (a, b), v in scores.items()]))
    return scores


def by_level(scores, pairs):
    """AUC of each disguise level against all innocent pairs of the same dataset."""
    negatives = [scores[p.a.id, p.b.id] for p in pairs if not p.label]
    levels = defaultdict(list)
    for p in pairs:
        if p.label:
            levels[p.level].append(scores[p.a.id, p.b.id])
    return {level: auc(values, negatives) for level, values in sorted(levels.items())}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--out", default=str(Path(__file__).parent / "results"))
    parser.add_argument("--tools", default="codedna,jplag,jplag-tuned,dolos")
    args = parser.parse_args()

    jar = Path(args.data, "jplag", "jplag.jar")
    available = {
        "codedna": CodeDNA,
        "jplag": lambda: JPlag(jar),
        "jplag-tuned": lambda: JPlag(jar, ["--normalize", "--match-merging"],
                                     "JPlag (normalize + match-merging)"),
        "dolos": lambda: Dolos(Path(args.data, "work")),
    }  # fmt: skip
    tools = [available[name]() for name in args.tools.split(",")]
    sets = {
        "ConPlag raw": conplag(args.data, 1),
        "ConPlag template-free": conplag(args.data, 2),
        "IR-Plag": ir_plag(args.data),
        "Cross-language (Java/C++)": cross_language(args.data),
        "XLCoST (fresh, 5 languages)": xlcost(args.data),
    }
    results = {"tools": {}, "datasets": {k: len(v) for k, v in sets.items()}}
    for tool in tools:
        print(f"== {tool.name}", flush=True)
        report, seconds = {}, {}
        all_scores = {}
        for name, pairs in sets.items():
            start = time.perf_counter()
            all_scores[name] = score_with_cache(tool, name, pairs, Path(args.data, "work", "cache"))
            seconds[name] = time.perf_counter() - start
            print(f"   scored {name} in {seconds[name]:.1f} s", flush=True)

        train = [p for p in sets["ConPlag template-free"] if p.split == "train"]
        threshold = best_threshold([all_scores["ConPlag template-free"][p.a.id, p.b.id]
                                    for p in train], [p.label for p in train])  # fmt: skip
        for name, pairs in sets.items():
            held_out = [p for p in pairs if p.split != "train"]
            report[name] = evaluate(all_scores[name], held_out, threshold)
            if any(p.level for p in pairs):
                report[name]["auc_by_level"] = by_level(all_scores[name], pairs)
        results["tools"][tool.name] = {
            "threshold": threshold,
            "seconds": seconds,
            "results": report,
            "failures": getattr(tool, "failures", []),
            # Every held-out pair's score, so confidence intervals can be computed later.
            "scores": {
                name: [[p.a.id, p.b.id, p.label, all_scores[name][p.a.id, p.b.id]]
                       for p in pairs if p.split != "train"]
                for name, pairs in sets.items()
            },
        }

    Path(args.out).mkdir(parents=True, exist_ok=True)
    out = Path(args.out, "results.json")
    out.write_text(json.dumps(results, indent=2, default=str))
    print(f"wrote {out}")
    for name in sets:
        print(f"\n{name}")
        for tool_name, data in results["tools"].items():
            r = data["results"][name]
            print(f"  {tool_name:38} AUC {r['auc']:.3f}  AP {r['average_precision']:.3f}  "
                  f"P {r['precision']:.2f} R {r['recall']:.2f} F1 {r['f1']:.2f}")  # fmt: skip


if __name__ == "__main__":
    main()
