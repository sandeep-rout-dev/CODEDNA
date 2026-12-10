"""Does the fingerprint index skip real plagiarism? Run whole classes, check labelled pairs.

Usage: python bench/index_recall.py --data C:/Users/KIIT/codedna-bench-data

Each IR-Plag case, cross-language case and ConPlag problem is analysed as one class with
analyse_batch. A labelled plagiarised pair the index never compared would score 0.
"""

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna import Submission, analyse_batch
from datasets import conplag, cross_language, ir_plag


def check(pairs):
    groups = defaultdict(list)
    for p in pairs:
        groups[p.a.group].append(p)
    positives = compared = 0
    for members in groups.values():
        items = {i.id: i for p in members for i in (p.a, p.b)}
        subs = [Submission(i, it.path.read_text(encoding="utf8", errors="replace"), it.language)
                for i, it in items.items()]  # fmt: skip
        result = analyse_batch(subs)
        seen = {frozenset((p.a, p.b)) for p in result.pairs}
        for p in members:
            if p.label:
                positives += 1
                compared += frozenset((p.a.id, p.b.id)) in seen
    return {"plagiarised pairs": positives, "compared by the index": compared,
            "share": compared / positives}  # fmt: skip


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--out", default=str(Path(__file__).parent / "results" / "index.json"))
    args = parser.parse_args()
    report = {}
    for name, pairs in (("IR-Plag", ir_plag(args.data)),
                        ("Cross-language", cross_language(args.data)),
                        ("ConPlag template-free", conplag(args.data, 2))):  # fmt: skip
        report[name] = check(pairs)
        print(name, report[name], flush=True)
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
