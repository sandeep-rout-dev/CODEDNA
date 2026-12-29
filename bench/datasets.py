"""Load benchmark pairs from the downloaded datasets (kept outside the repository).

Every pair says which files to compare, whether it is plagiarised (1) or not (0), and,
where known, which file is the original.
"""

import csv
import re
from dataclasses import dataclass
from pathlib import Path

EXTENSIONS = {".java": "java", ".cpp": "cpp", ".c": "c", ".py": "python", ".js": "javascript"}


@dataclass(frozen=True)
class Item:
    id: str  # unique across the whole benchmark
    path: Path
    language: str
    group: str  # problem or case: tools that need batches are run per group


@dataclass(frozen=True)
class Pair:
    a: Item
    b: Item
    label: int
    split: str  # "train", "test", or "all"
    level: str | None = None  # IR-Plag disguise level, L1 (light) to L6 (heavy)
    original: str | None = None  # id of the known original, when there is one


def _source(folder):
    files = [p for p in sorted(Path(folder).iterdir()) if p.suffix in EXTENSIONS]
    if len(files) != 1:
        raise ValueError(f"expected one source file in {folder}, found {len(files)}")
    return files[0]


def _item(prefix, root, path, group):
    """The id is the full path below the dataset root, so it is unique across cases."""
    return Item(f"{prefix}/{path.relative_to(root).as_posix()}", path, EXTENSIONS[path.suffix],
                group)  # fmt: skip


def ir_plag_style(root, prefix):
    """Folders shaped like IR-Plag: case/{original, plagiarized/L1..L6/NN, non-plagiarized/NN}."""
    root, pairs = Path(root), []
    for case in sorted(p for p in Path(root).iterdir() if p.is_dir() and p.name.startswith("case-")):
        group = f"{prefix}/{case.name}"
        original = _item(prefix, root, _source(case / "original"), group)
        for level in sorted((case / "plagiarized").iterdir()):
            for sub in sorted(level.iterdir()):
                pairs.append(Pair(original, _item(prefix, root, _source(sub), group), 1, "all",
                                  level.name, original.id))  # fmt: skip
        for sub in sorted((case / "non-plagiarized").iterdir()):
            pairs.append(Pair(original, _item(prefix, root, _source(sub), group), 0, "all"))
    return pairs


def ir_plag(data):
    return ir_plag_style(Path(data, "irplag/data/IR-Plag-Dataset"), "irplag")


def cross_language(data):
    """IR-Plag with the original, or every other file, translated from Java to C++."""
    return ir_plag_style(Path(data, "thesis/repro/crossLang"), "cross")


def conplag(data, version=2):
    """ConPlag: version 1 is raw, version 2 has contest templates removed."""
    base = Path(data, "conplag/versions")
    split = {}
    for name in ("train", "test"):
        for line in (base / f"{name}_pairs.csv").read_text().split():
            split[line.strip()] = name
    pairs = []
    with open(base / "labels.csv", newline="") as handle:
        for row in csv.DictReader(handle):
            folder = base / f"version_{version}" / f"{row['sub1']}_{row['sub2']}"
            group = f"conplag/{row['problem']}"
            a = Item(f"conplag{version}/{folder.name}/{row['sub1']}", folder / f"{row['sub1']}.java", "java", group)
            b = Item(f"conplag{version}/{folder.name}/{row['sub2']}", folder / f"{row['sub2']}.java", "java", group)
            key = f"{row['sub1']}_{row['sub2']}"
            pairs.append(Pair(a, b, int(row["verdict"]), split.get(key, "train")))
    return pairs


def progpedia_class(data, problem, limit=None):
    """Accepted student submissions for one PROGpedia problem, in any of its languages."""
    folder = Path(data, "progpedia", problem, "ACCEPTED")
    items = []
    for sub in sorted(folder.iterdir()):
        files = [p for p in sub.iterdir() if p.suffix in EXTENSIONS]
        if len(files) == 1:
            items.append(Item(f"progpedia/{problem}/{sub.name}", files[0],
                              EXTENSIONS[files[0].suffix], problem))  # fmt: skip
    return items[:limit] if limit else items


XLCOST_PAIRS = ["C++-Python", "Java-Python", "C-Python", "Java-C++", "C++-C", "Java-C",
                "C++-Javascript", "C-Javascript", "Java-Javascript", "Python-Javascript"]
XLCOST_EXT = {"C++": ("cpp", "cpp"), "Java": ("java", "java"), "Python": ("python", "py"),
              "C": ("c", "c"), "Javascript": ("javascript", "js"),
              "C#": ("csharp", "cs"), "PHP": ("php", "php")}  # fmt: skip
# Added with C# and PHP; kept apart so that the first table stays comparable.
XLCOST_NEWER = ["C++-C#", "Java-C#", "Python-C#", "C-C#", "Javascript-C#",
                "C++-PHP", "Java-PHP", "Python-PHP", "C-PHP", "Javascript-PHP", "PHP-C#"]  # fmt: skip


def _untokenise(tokens, language):
    """XLCoST stores programs as one line of tokens; rebuild parsable source."""
    if language == "php":
        joined = re.sub(r"\$ (?=\w)", "$", " ".join(tokens))
        for apart, whole in (("< ? php", "<?php"), ("? >", "?>"), ("= >", "=>")):
            joined = joined.replace(apart, whole)
        return joined
    if language != "python":
        return " ".join(tokens).replace(" NEW_LINE ", "\n").replace("NEW_LINE", "\n")
    lines, current, depth = [], [], 0
    for token in tokens:
        if token == "NEW_LINE":
            lines.append("    " * depth + " ".join(current))
            current = []
        elif token == "INDENT":
            depth += 1
        elif token == "DEDENT":
            depth = max(0, depth - 1)
        else:
            current.append(token)
    if current:
        lines.append("    " * depth + " ".join(current))
    return "\n".join(lines) + "\n"


def xlcost(data, per_pair=300, names=XLCOST_PAIRS):
    """XLCoST test split: the same program translated between two languages (plagiarised
    translation, label 1) against a different program of similar length in the same two
    languages (label 0). Used only as a fresh, unseen test set."""
    base = Path(data, "xlcost/XLCoST_data/generation/pair_data_tok_full")
    out = Path(data, "xlcost/programs")
    pairs = []
    for name in names:
        left, right = name.split("-")
        sides = []
        for lang in (left, right):
            language, ext = XLCOST_EXT[lang]
            lines = (base / name / f"test-{name}-tok.{ext}").read_text(encoding="utf8").splitlines()
            ids = [line.strip() for line in
                   (base / name / f"test-{lang}-map.jsonl").read_text().splitlines()]  # fmt: skip
            items = []
            for i, line in enumerate(lines[:per_pair]):
                path = out / name / lang / f"{i}.{ext}"
                if not path.exists():
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text(_untokenise(line.split(), language), encoding="utf8")
                items.append((Item(f"xlcost/{name}/{lang}/{i}", path, language,
                                   f"xlcost/{name}/{i // 50}"), ids[i], len(line.split())))
            sides.append(items)
        lefts, rights = sides
        for i, (a, problem, size) in enumerate(lefts):
            b, _, _ = rights[i]
            pairs.append(Pair(a, b, 1, "all"))
            others = [(abs(n - size), j) for j, (_, p, n) in enumerate(rights) if p != problem]
            if others:
                _, j = min(others)
                pairs.append(Pair(a, rights[j][0], 0, "all"))
    return pairs
