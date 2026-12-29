"""Text Similarity on PAN 2013's text alignment corpus: pairs of web texts, with passages of one put into
the other as they are, shuffled and reworded by a machine, translated there and back, or summed up.

    python bench/text.py --data <folder> --part train --grid     choose SEED, GAP and LEAST (practice half)
    python bench/text.py --data <folder> --part test             measure once (test half)

Recall is the share of the copied characters that were marked; precision the share of the marked
characters that were copied. The corpus states no licence: it stays on the computer that measures.
"""

import argparse
import json
import random
import re
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from metrics import auc

from codedna.prose import GAP, LEAST, SEED, compare_texts, prepare_text

KINDS = {"01-no-plagiarism": "nothing copied", "02-no-obfuscation": "copied as it is",
         "03-random-obfuscation": "shuffled and reworded by machine",
         "04-translation-obfuscation": "translated there and back", "05-summary-obfuscation": "summed up"}  # fmt: skip


GRID = ((3, 4, 5), (6, 12, 20), (6, 9, 12))  # tried on the practice half


def unpack(data, part):
    """The folder of one half, unpacked once."""
    out = Path(data, "pan13", part)
    if not out.exists():
        with zipfile.ZipFile(Path(data, "pan13", "pan13.zip")) as outer:
            name = next(n for n in outer.namelist() if ("training" if part == "train" else "test-corpus") in n.split("/")[-1])
            with outer.open(name) as inner, zipfile.ZipFile(inner) as z:
                z.extractall(out)
    return next(p.parent for p in out.rglob("01-no-plagiarism"))


def pairs(folder, per_kind=None):
    for kind in KINDS:
        here = folder / kind
        listed = [line.split() for line in (here / "pairs").read_text().splitlines() if line.strip()]
        if per_kind and len(listed) > per_kind:
            listed = random.Random(1).sample(listed, per_kind)
        for suspect, source in listed:
            yield str(folder), kind, suspect, source


def copied(folder, kind, suspect, source):
    """[(start, end)] of the copied passages in the suspicious text and in its source."""
    path = Path(folder, kind, f"{suspect[:-4]}-{source[:-4]}.xml")
    found = re.findall(r"<feature[^>]*name=\"plagiarism\"[^>]*/?>", path.read_text(encoding="utf8")) if path.exists() else []

    def number(tag, name):
        return int(re.search(rf'{name}="(\d+)"', tag).group(1))

    return [(number(t, "this_offset"), number(t, "this_offset") + number(t, "this_length")) for t in found]


def measure(job):
    (folder, kind, suspect, source), settings = job
    a = prepare_text({"a": Path(folder, "susp", suspect).read_text(encoding="utf8", errors="replace")})
    b = prepare_text({"b": Path(folder, "src", source).read_text(encoding="utf8", errors="replace")})
    truth = set()
    for start, end in copied(folder, kind, suspect, source):
        truth.update(range(start, end))
    out = {}
    for seed, gap, least in settings:
        c = compare_texts(a, b, seed, gap, least)
        marked = set()
        for p in c.passages:
            marked.update(range(a.words[p.a[0]].start, a.words[p.a[1] - 1].end))
        both = len(marked & truth)
        out[seed, gap, least] = (both, len(marked), len(truth), c.score)
    return kind, out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True)
    parser.add_argument("--part", choices=("train", "test"), required=True)
    parser.add_argument("--grid", action="store_true")
    parser.add_argument("--per-kind", type=int)
    args = parser.parse_args()
    settings = [(s, g, m) for s in GRID[0] for g in GRID[1] for m in GRID[2]] if args.grid else [(SEED, GAP, LEAST)]
    jobs = [(p, settings) for p in pairs(unpack(args.data, args.part), args.per_kind)]
    with ProcessPoolExecutor(8) as pool:
        rows = list(pool.map(measure, jobs, chunksize=20))
    report = {}
    for setting in settings:
        lines = {}
        none = [out[setting][3] for kind, out in rows if kind.startswith("01")]
        for kind, label in KINDS.items():
            mine = [out[setting] for k, out in rows if k == kind]
            both, marked, truth = (sum(r[i] for r in mine) for i in range(3))
            lines[label] = {"pairs": len(mine), "recall": both / truth if truth else None,
                            "precision": both / marked if marked else None, "with a passage": sum(r[1] > 0 for r in mine),
                            "auc": auc([r[3] for r in mine], none) if truth else None}  # fmt: skip
        report[f"seed {setting[0]}, gap {setting[1]}, least {setting[2]}"] = lines
        print(f"seed {setting[0]} gap {setting[1]:2} least {setting[2]:2}  " + "  ".join(
            f"{k.split(' ')[0]}: R {v['recall']:.2f} P {v['precision'] or 0:.2f}" if v["recall"] is not None
            else f"nothing: {v['with a passage']}/{v['pairs']} marked" for k, v in lines.items()), flush=True)  # fmt: skip
    if not args.grid:
        print(json.dumps(report, indent=1))
        Path(__file__).parent.joinpath("results", "text.json").write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
