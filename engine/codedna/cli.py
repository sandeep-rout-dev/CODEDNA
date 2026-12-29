"""The command line: `codedna compare A B` and `codedna class FOLDER`.

It reads files and compares them. It never runs submitted code and never uses the network.
"""

import argparse
import csv
import json
import os
import re
import sys
from pathlib import Path

from . import __version__, web
from .batch import Submission, analyse_batch
from .parsing import detect_language

LEFT_OUT = {"node_modules", "__pycache__", "venv", "build", "dist", "target", "bin", "obj", "out"}
ABOUT = "Scores are evidence for a person to review. They are not a judgement about any student."
COLUMNS = ["Submission A", "Submission B", "Score", "Stands out by", "Listed for review"]
SHOWN = 20


class UsageError(Exception):
    """Something the person can put right; the message is all they need."""


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):  # an old Windows console can't show every name
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")
    asked = _arguments().parse_args(argv)
    try:
        return asked.run(asked)
    except (UsageError, OSError) as error:
        print(f"codedna: {error}", file=sys.stderr)
        return 2


def _arguments():
    parser = argparse.ArgumentParser(prog="codedna", description="Compare programs by how they are built.")  # fmt: skip
    parser.add_argument("--version", action="version", version=f"codedna {__version__}")
    commands = parser.add_subparsers(required=True, metavar="command")
    two = commands.add_parser("compare", help="compare two programs")
    two.add_argument("a", type=Path, help="a file, or the folder of one project")
    two.add_argument("b", type=Path)
    two.set_defaults(run=_compare)
    many = commands.add_parser("class", help="compare every submission in a folder")
    many.add_argument("folder", type=Path, help="holds one folder or one file for each submission")
    many.add_argument("--csv", type=Path, metavar="FILE", help="also save every pair as a spreadsheet")
    many.set_defaults(run=_class)
    for command in (two, many):
        command.add_argument("--starter", type=Path, metavar="PATH",
                             help="starter code to leave out: a file or a folder")  # fmt: skip
        command.add_argument("--json", action="store_true", help="print the result as JSON")
    return parser


def _compare(asked):
    names = [asked.a.name, asked.b.name]
    if names[0] == names[1]:
        names = [str(asked.a), str(asked.b)]
    sides = {}
    for side, name, path in zip("ab", names, (asked.a, asked.b)):
        files = _read(path)
        if not files:
            raise UsageError(f"{path} holds no program in a language CodeDNA reads")
        sides[side] = {"name": name, "submittedAt": None, "files": _listed(files)}
    found = json.loads(web.compare_pair(json.dumps({**sides, "starter": _listed(_starter(asked))})))
    for side, problem in found["problems"].items():
        raise UsageError(f"{sides[side]['name']}: {problem}")
    if asked.json:
        print(json.dumps(found, ensure_ascii=False, indent=2))
        return 0

    def named(text):
        return text.replace(web.A, names[0]).replace(web.B, names[1])

    for side, warning in found["warnings"].items():
        print(f"{sides[side]['name']}: {warning}", file=sys.stderr)
    print(f"Score {found['score']:.2f}\n{named(found['detail']['summary'])}")
    for reason in found["detail"]["reasons"]:
        print(f"  - {named(reason['text'])}")
    return 0


def _class(asked):
    if not asked.folder.is_dir():
        raise UsageError(f"{asked.folder} is not a folder")
    submissions, unread = [], {}
    for entry in sorted(asked.folder.iterdir()):
        if entry.name.startswith(".") or not (entry.is_dir() or detect_language(entry.name)):
            continue
        files = _read(entry)
        if not files:
            unread[entry.name] = "No supported source files in this submission"
        elif len(files) == 1:
            [(path, text)] = files.items()
            submissions.append(Submission(entry.name, text, detect_language(path)))
        else:
            submissions.append(Submission(entry.name, files))
    if len(submissions) < 2:
        raise UsageError(f"{asked.folder} needs at least two submissions: a folder or a file for each")
    templates = {}
    for path, text in _starter(asked).items():
        templates.setdefault(detect_language(path), []).append(text)
    result = analyse_batch(submissions, templates)
    review = {(p.a, p.b) for p in result.to_review()}
    if asked.csv:
        _save(asked.csv, result, review)
    for name, reason in {**unread, **result.failed}.items():
        print(f"Skipped {name}: {reason}", file=sys.stderr)
    if asked.json:
        print(json.dumps({
            "method": result.method, "totalPairs": result.total_pairs, "compared": result.compared,
            "skipped": {**unread, **result.failed},
            "pairs": [{"a": p.a, "b": p.b, "score": p.comparison.score, "standout": p.standout,
                       "review": (p.a, p.b) in review} for p in result.pairs],
        }, ensure_ascii=False, indent=2))  # fmt: skip
        return 0
    if result.method != "all pairs":
        print(f"A large class: {result.compared:,} of {result.total_pairs:,} pairs were compared in full.")
    print(f"{len(result.profiles)} submissions, {len(review)} of {result.compared:,} compared pairs to review\n")
    print("score  stands out  review  pair")
    for p in result.pairs[:SHOWN]:
        above = "     -" if p.standout is None else f"{p.standout:6.2f}"
        mark = "yes" if (p.a, p.b) in review else ""
        print(f" {p.comparison.score:.2f}      {above}  {mark:6}  {p.a} ~ {p.b}")
    if len(result.pairs) > SHOWN:
        print(f"... and {len(result.pairs) - SHOWN:,} more. Use --csv or --json for all of them.")
    print(f"\n{ABOUT}\nA pair that isn't listed for review has not been cleared.")
    return 0


def _read(path):
    """{path inside the submission: text} of the source files in a file or folder."""
    if path.is_file():
        return {path.name: _text(path)} if detect_language(path.name) else {}
    if not path.is_dir():
        raise UsageError(f"{path} does not exist")
    files = {}
    for folder, inside, names in os.walk(path):
        inside[:] = sorted(d for d in inside if d.lower() not in LEFT_OUT and not d.startswith("."))
        for name in sorted(names):
            if detect_language(name) and not name.startswith("."):
                file = Path(folder, name)
                files[file.relative_to(path).as_posix()] = _text(file)
    return files


def _text(path):
    data = path.read_bytes()
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", "replace")


def _starter(asked):
    return _read(asked.starter) if asked.starter else {}


def _listed(files):
    return [{"path": path, "text": text} for path, text in files.items()]


def cell(text):
    """A name comes from a student's file: one that begins like a formula gets a ' in front."""
    return f"'{text}" if re.match(r"\s*[=+\-@＝＋－＠]|[\t\r\n]", text) else text


def _save(path, result, review):
    """The same columns as the website's spreadsheet; see web/src/store/csv.ts."""
    with open(path, "w", encoding="utf-8-sig", newline="") as file:
        out = csv.writer(file)
        out.writerow([ABOUT])
        out.writerow(COLUMNS)
        for p in result.pairs:
            above = "" if p.standout is None else f"{p.standout:.4f}"
            out.writerow([cell(p.a), cell(p.b), f"{p.comparison.score:.4f}", above,
                          "Yes" if (p.a, p.b) in review else "No"])  # fmt: skip
