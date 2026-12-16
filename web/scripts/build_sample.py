"""Make the sample class that opens without the engine.

    python web/scripts/build_sample.py

Fourteen invented students solve one task: report the average, highest and lowest mark, and
how many passed. Three pairs are related: a Java program translated to Python, a C program
rewritten in C++ with helper functions, and a Python program with everything renamed. Gita,
Hari and Ira wrote honest, similar answers; Gita and Ira are listed for review all the same,
which shows why a person has to judge. Run it again after any change to the engine.
"""

import csv
import json
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB.parent / "engine"))

from codedna import web  # noqa: E402

SAMPLE, OUT = WEB / "sample", WEB / "public" / "sample.json"
MADE = "2026-03-04T09:00:00.000Z"


def submissions():
    with open(SAMPLE / "times.csv", encoding="utf8", newline="") as rows:
        times = {r["name"]: r["time"].replace(" ", "T") + ":00.000Z" for r in csv.DictReader(rows)}
    return [
        {"name": folder.name, "submittedAt": times.get(folder.name),
         "files": [{"path": f.name, "text": f.read_text(encoding="utf8")}
                   for f in sorted(folder.iterdir()) if f.suffix != ".txt"]}
        for folder in sorted(SAMPLE.iterdir()) if folder.is_dir()
    ]  # fmt: skip


def build():
    people = submissions()
    web.load([web.prepare_slice(json.dumps({"submissions": people, "starter": []}))])
    result = json.loads(web.finish([web.compare_range(0, 10**9)]))
    by_name = {p["name"]: p for p in people}
    for p in result["pairs"]:  # every pair, so that the sample never needs the engine
        result["details"][web._json([p["a"], p["b"]])] = json.loads(web.explain_pair(json.dumps({
            "a": by_name[p["a"]], "b": by_name[p["b"]], "starter": [],
            "percentile": p["percentile"], "standout": p["standout"],
        })))  # fmt: skip
    return {
        "id": "sample", "title": "Sample class: marks report", "createdAt": MADE, "changedAt": MADE,
        "comparedAt": MADE, "backedUpAt": MADE, "submissions": people, "starter": [], "result": result,
    }  # fmt: skip


def text():
    return json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n"


if __name__ == "__main__":
    OUT.write_text(text(), encoding="utf8", newline="\n")
    print(f"{OUT.name}: {OUT.stat().st_size / 1000:.0f} kB")
