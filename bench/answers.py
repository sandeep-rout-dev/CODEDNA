"""Text Similarity on Clough and Stevenson's short answers: 95 students' answers to 5 questions, written
honestly or from a Wikipedia article: copied, lightly revised or heavily revised.

    python bench/answers.py --data <folder> --part practice --grid     questions a, b and c
    python bench/answers.py --data <folder> --part test                questions d and e: measure once

Data: P. Clough and M. Stevenson, "Developing a corpus of plagiarised short answers" (2011), as
republished by Udacity (data.zip). It stays on the computer that measures.
"""

import argparse
import csv
import io
import json
import sys
import zipfile
from itertools import combinations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from metrics import auc

from codedna.prose import GAP, LEAST, SEED, compare_texts, prepare_text

LEVELS = {"cut": "copied", "light": "lightly revised", "heavy": "heavily revised"}


def load(data, questions):
    """{question: {name: (level, Prose)}}"""
    out = {q: {} for q in questions}
    with zipfile.ZipFile(Path(data, "short-answers", "data.zip")) as z:
        rows = csv.DictReader(io.StringIO(z.read("data/file_information.csv").decode()))
        for r in rows:
            if r["Task"] in out:
                raw = z.read(f"data/{r['File']}")
                try:
                    text = raw.decode("utf8")
                except UnicodeDecodeError:
                    text = raw.decode("cp1252", "replace")
                out[r["Task"]][r["File"]] = (r["Category"], prepare_text({"a.txt": text}))
    return out


def measure(classes, setting):
    copies = {level: [] for level in LEVELS}
    honest, honest_source = [], []
    for people in classes.values():
        source = next(p for level, p in people.values() if level == "orig")
        for level, p in people.values():
            if level in copies:
                copies[level].append(compare_texts(p, source, *setting).score)
            elif level == "non":
                honest_source.append(compare_texts(p, source, *setting).score)
        own = [p for level, p in people.values() if level == "non"]
        honest += [compare_texts(x, y, *setting).score for x, y in combinations(own, 2)]
    return {
        "honest pairs on one question": {"pairs": len(honest), "with a passage": sum(s > 0 for s in honest),
                                         "0.30 or more": sum(s >= 0.3 for s in honest), "highest": max(honest)},
        "honest answers against the article": {"pairs": len(honest_source), "with a passage": sum(s > 0 for s in honest_source),
                                               "0.30 or more": sum(s >= 0.3 for s in honest_source)},
        **{LEVELS[k]: {"answers": len(v), "auc": auc(v, honest), "0.30 or more": sum(s >= 0.3 for s in v),
                       "middle score": sorted(v)[len(v) // 2]} for k, v in copies.items()},
    }  # fmt: skip


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--part", choices=("practice", "test"), required=True)
    parser.add_argument("--grid", action="store_true")
    args = parser.parse_args()
    classes = load(args.data, "abc" if args.part == "practice" else "de")
    grid = [(s, g, m) for s in (3, 4, 6) for g in (4, 8, 12) for m in (6, 9, 12, 15)]
    for setting in grid if args.grid else [(SEED, GAP, LEAST)]:
        r = measure(classes, setting)
        h = r["honest pairs on one question"]
        print(f"seed {setting[0]} gap {setting[1]:2} least {setting[2]:2}  honest: {h['with a passage']:2}/{h['pairs']} with a passage, "
              f"{h['0.30 or more']} at 0.30, highest {h['highest']:.2f} |", "  ".join(
                  f"{k}: AUC {r[k]['auc']:.3f}, {r[k]['0.30 or more']}/{r[k]['answers']}, middle {r[k]['middle score']:.2f}" for k in LEVELS.values()))  # fmt: skip
    if not args.grid:
        print(json.dumps(r, indent=1))
        Path(__file__).parent.joinpath("results", "answers.json").write_text(json.dumps(r, indent=2))


if __name__ == "__main__":
    main()
