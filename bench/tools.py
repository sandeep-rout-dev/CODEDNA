"""Adapters that give every tool the same job: score a list of pairs in [0, 1]."""

import csv
import os
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict
from pathlib import Path
from typing import ClassVar

sys.path.insert(0, str(Path(__file__).parents[1] / "engine"))
from codedna import SourceError, compare, normalise, prepare


class CodeDNA:
    name = "CodeDNA"

    def __init__(self):
        self.cache = {}

    def _prepared(self, item):
        if item.id not in self.cache:
            source = item.path.read_text(encoding="utf8", errors="replace")
            try:
                self.cache[item.id] = prepare(normalise(source, item.language))
            except SourceError:
                self.cache[item.id] = None
        return self.cache[item.id]

    def score(self, pairs):
        out = {}
        for p in pairs:
            a, b = self._prepared(p.a), self._prepared(p.b)
            out[p.a.id, p.b.id] = compare(a, b).score if a and b else 0.0
        return out

    def comparison(self, pair):
        return compare(self._prepared(pair.a), self._prepared(pair.b))


class JPlag:
    """Runs the official JPlag jar once per group and reads its CSV export."""

    LANGUAGES: ClassVar[dict] = {"java": "java", "cpp": "cpp", "c": "c", "python": "python3",
                 "javascript": "javascript"}  # fmt: skip

    def __init__(self, jar, extra=(), name="JPlag"):
        self.jar, self.extra, self.name = str(jar), list(extra), name
        self.failures = []

    def score(self, pairs):
        groups = defaultdict(list)
        for p in pairs:
            groups[p.a.group].append(p)
        out = {}
        for group, members in groups.items():
            out.update(self._run_group(group, members))
        return out

    def _run_group(self, group, pairs):
        items = {i.id: i for p in pairs for i in (p.a, p.b)}
        names = {item_id: f"s{n}" for n, item_id in enumerate(sorted(items))}
        languages = {i.language for i in items.values()}
        language = self.LANGUAGES[languages.pop()] if len(languages) == 1 else "multi"
        with tempfile.TemporaryDirectory(prefix="jplag-") as work:
            root = Path(work, "root")
            for item_id, item in items.items():
                folder = root / names[item_id]
                folder.mkdir(parents=True)
                shutil.copy(item.path, folder / item.path.name)
            command = ["java", "-jar", self.jar, str(root), "-l", language, "--csv-export",
                       "-r", str(Path(work, "out")), "-M", "RUN", "--cluster-skip", *self.extra]
            done = subprocess.run(command, capture_output=True, text=True, check=False,
                                  timeout=1800)  # fmt: skip
            found = {}
            results = Path(work, "out", "results.csv")
            if done.returncode != 0 or not results.exists():
                self.failures.append((group, done.stderr[-500:] or done.stdout[-500:]))
            else:
                with open(results, newline="") as handle:
                    for row in csv.DictReader(handle):
                        score = float(row["averageSimilarity"])
                        found[row["submissionName1"], row["submissionName2"]] = score
                        found[row["submissionName2"], row["submissionName1"]] = score
        # A submission JPlag could not parse has no row: it scores 0, as a reviewer would see.
        return {(p.a.id, p.b.id): found.get((names[p.a.id], names[p.b.id]), 0.0) for p in pairs}


DOLOS_SCRIPT = r"""
export PATH="$HOME/codedna-dolos/node-v22.24.0-linux-x64/bin:/usr/bin:/bin"
cd ~/codedna-dolos
out=$(mktemp -d)
mapfile -t files < "$1"
npx dolos run $2 -f csv -o "$out/report" "${files[@]}" > "$out/log" 2>&1
status=$?
if [ -f "$out/report/pairs.csv" ]; then cat "$out/report/pairs.csv"; else tail -5 "$out/log" >&2; fi
rm -rf "$out"
exit $status
"""


def wsl_path(path):
    """C:/Users/x -> /mnt/c/Users/x"""
    text = Path(path).resolve().as_posix()
    return f"/mnt/{text[0].lower()}{text[2:]}"


class Dolos:
    """Runs the official Dolos CLI (inside WSL Ubuntu, where its parsers build) per group."""

    LANGUAGES: ClassVar[dict] = {"java": "java", "cpp": "cpp", "c": "c", "python": "python",
                 "javascript": "javascript"}  # fmt: skip

    def __init__(self, workdir, name="Dolos"):
        self.workdir = Path(workdir)
        self.name = name
        self.failures = []
        self.script = self.workdir / "run-dolos.sh"
        self.script.write_text(DOLOS_SCRIPT.lstrip(), newline="\n")

    def score(self, pairs):
        groups = defaultdict(list)
        for p in pairs:
            groups[p.a.group].append(p)
        out = {}
        for group, members in groups.items():
            out.update(self._run_group(group, members))
        return out

    def _run_group(self, group, pairs):
        items = {i.id: i for p in pairs for i in (p.a, p.b)}
        paths = {item_id: wsl_path(item.path) for item_id, item in items.items()}
        languages = {i.language for i in items.values()}
        # Dolos needs one language per run; a mixed group gets no -l and Dolos decides.
        option = f"-l {self.LANGUAGES[next(iter(languages))]}" if len(languages) == 1 else ""
        listing = self.workdir / "files.txt"
        listing.write_text("\n".join(sorted(set(paths.values()))) + "\n", newline="\n")
        command = ["wsl.exe", "-d", "Ubuntu-24.04", "--", "bash", wsl_path(self.script),
                   wsl_path(listing), option]  # fmt: skip
        done = subprocess.run(command, capture_output=True, check=False, timeout=1800,
                              env={**os.environ, "MSYS_NO_PATHCONV": "1"})  # fmt: skip
        found = {}
        text = done.stdout.decode("utf8", "replace")
        if done.returncode != 0 or not text.startswith("id,"):
            message = done.stderr.decode("utf8", "replace").replace("\0", "")
            self.failures.append((group, message[-500:]))
        else:
            for row in csv.DictReader(text.splitlines()):
                score = float(row["similarity"])
                found[row["leftFilePath"], row["rightFilePath"]] = score
                found[row["rightFilePath"], row["leftFilePath"]] = score
        return {(p.a.id, p.b.id): found.get((paths[p.a.id], paths[p.b.id]), 0.0) for p in pairs}
