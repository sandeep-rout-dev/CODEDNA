"""Make the sample class that opens without the engine.

    python web/scripts/build_sample.py

Seventeen invented students solve one task: report the average, highest and lowest mark, and
how many passed. Three pairs are related: a Java program translated to Python, a C program
rewritten in C++ with helper functions, and a Python program with everything renamed. Gita,
Hari and Ira wrote honest, similar answers; Gita and Ira are listed for review all the same,
which shows why a person has to judge.

The class also has tests, run by the website's own drivers (Python, and Node for the others) and judged by the engine. Omar and
Priya wrote different programs with the same mistake: a mark of exactly 40 does not pass. Run it
again after any change to the engine or the driver.
"""

import csv
import json
import subprocess
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB.parent / "engine"))

from codedna import sandbox, web  # noqa: E402

SAMPLE, OUT = WEB / "sample", WEB / "public" / "sample.json"
MADE = "2026-03-04T09:00:00.000Z"
LANGUAGES = {".py": "Python", ".java": "Java", ".c": "C", ".cpp": "C++", ".js": "JavaScript"}
# One line of marks, read as most of the Python students read it. The answers are numbers only,
# as everyone words them differently.
SETTINGS = {
    "kind": "program",
    "tests": [{"input": "50 30 70\n", "expected": "50 70 30 2"},
              {"input": "40 80 0\n", "expected": "40 80 0 2"},
              {"input": "100\n", "expected": "100 100 100 1"},
              {"input": "39 41\n", "expected": "40 41 39 1"}],
    "tolerance": 0.01, "numbersOnly": True, "seconds": 5, "main": {},
}  # fmt: skip


def submissions():
    with open(SAMPLE / "times.csv", encoding="utf8", newline="") as rows:
        times = {r["name"]: r["time"].replace(" ", "T") + ":00.000Z" for r in csv.DictReader(rows)}
    return [
        {"name": folder.name, "submittedAt": times.get(folder.name),
         "files": [{"path": f.name, "text": f.read_text(encoding="utf8")}
                   for f in sorted(folder.iterdir()) if f.suffix != ".txt"]}
        for folder in sorted(SAMPLE.iterdir()) if folder.is_dir()
    ]  # fmt: skip


def run_tests(people):
    """What the website's Run tests gives, made the same way."""
    runs, not_run = [], {}
    for person in people:
        runnable = [f["path"] for f in person["files"] if f["path"].endswith((".py", ".js", ".c", ".cpp", ".java"))]
        if len(runnable) != 1:
            others = sorted({LANGUAGES[Path(f["path"]).suffix] for f in person["files"]})
            not_run[person["name"]] = f"{' and '.join(others)}, so it was not run" if others else "No program file"
            continue
        reports, main = [], runnable[0]
        request = json.dumps({
            "files": person["files"], "main": main, "kind": SETTINGS["kind"],
            "tests": [t["input"] for t in SETTINGS["tests"]], "outputLimit": 64_000,
        })  # fmt: skip
        if main.endswith(".py"):
            sandbox.run(request, lambda message: reports.append(json.loads(message)))
        else:
            said = subprocess.run(["node", *(["--liftoff-only"] if main.endswith(".java") else []), str(WEB / "scripts" / "run-script.mjs")], input=request.encode(),
                                  capture_output=True, check=True)  # fmt: skip
            lines = said.stdout.decode().splitlines()  # the compiler's package says how far it is loaded
            reports = [json.loads(line) for line in lines if line.startswith("{")]
        cases = [{k: r[k] for k in ("status", "output", "detail", "path", "line")} for r in reports if "case" in r]
        runs.append({"name": person["name"], "main": main, "cases": cases})
    judged = json.loads(web.judge_tests(json.dumps({"settings": SETTINGS, "runs": runs})))
    results = {"ranAt": MADE, "complete": True, "settings": SETTINGS, "notRun": not_run, **judged}
    return {"settings": SETTINGS, "results": results}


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
        "tests": run_tests(people),
    }  # fmt: skip


def text():
    return json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n"


if __name__ == "__main__":
    OUT.write_text(text(), encoding="utf8", newline="\n")
    print(f"{OUT.name}: {OUT.stat().st_size / 1000:.0f} kB")
