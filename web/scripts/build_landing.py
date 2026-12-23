"""Work out what the landing page shows of the engine, so that none of it is made up.

python web/scripts/build_landing.py
"""

import json
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB.parent / "engine"))

from codedna import web
from codedna.pipeline import normalise
from codedna.similarity import prepare

OUT = WEB / "src" / "pages" / "landing.json"
CODE = "best = marks[0]\nfor m in marks:\n    if m > best:\n        best = m\n"
ENDING = {"python": "py", "cpp": "cpp"}

# One small function in every language. The front page shows its loop and its condition in a row
# each, and says that the engine reads every version in a row the same way: `ideas` checks it.
BEST = {
    "C": "int top(int marks[], int n) { int best = marks[0]; for (int i = 0; i < n; i++) "
    "{ int m = marks[i]; if (m > best) best = m; } return best; }",
    "C++": "int top(vector<int> marks) { int best = marks[0]; for (int m : marks) "
    "{ if (m > best) best = m; } return best; }",
    "Java": "class A { static int top(int[] marks) { int best = marks[0]; for (int m : marks) "
    "{ if (m > best) { best = m; } } return best; } }",
    "JavaScript": "function top(marks) { let best = marks[0]; for (const m of marks) "
    "{ if (m > best) best = m; } return best; }",
    "Python": "def top(marks):\n    best = marks[0]\n    for m in marks:\n"
    "        if m > best: best = m\n    return best\n",
}
LOOP = {  # C has no loop over a list: it needs the length as well, so it is not in this row
    "Python": "for m in marks:",
    "Java": "for (int m : marks)",
    "JavaScript": "for (const m of marks)",
    "C++": "for (int m : marks)",
}
CHOICE = {
    "C": "if (m > best) best = m;",
    "Python": "if m > best: best = m",
    "JavaScript": "if (m > best) best = m;",
    "C++": "if (m > best) best = m;",
    "Java": "if (m > best) { best = m; }",
}


def tree(node, depth=0):
    yield [depth, node.kind, node.text or ""]
    for child in node.children:
        yield from tree(child, depth + 1)


def find(node, kind):
    if node.kind == kind:
        return node
    return next((f for f in (find(child, kind) for child in node.children) if f), None)


def ideas():
    """The rows shown, after checking that the engine sees one structure in each of them."""
    names = {"C++": "cpp"}
    roots = {
        name: normalise(code, names.get(name, name.lower())).root for name, code in BEST.items()
    }
    for row, kind in ((LOOP, "LOOP"), (CHOICE, "IF")):
        shapes = {str([k for _, k, _ in tree(find(roots[name], kind))]) for name in row}
        assert len(shapes) == 1, f"The engine no longer reads these alike: {row}"
        assert all(shown in BEST[name] for name, shown in row.items())
    return [[[name, shown] for name, shown in row.items()] for row in (LOOP, CHOICE)]


def sample_class():
    """The sample class's own scores, for the picture of a class: linked students first."""
    found = json.loads((WEB / "public" / "sample.json").read_text(encoding="utf8"))["result"]
    linked = [name for group in found["groups"]["0.50"] for name in group]
    names = linked + [name for name in found["analysed"] if name not in linked]
    score = {frozenset((p["a"], p["b"])): p for p in found["pairs"]}
    pair = score[frozenset(("asha", "bilal"))]
    return {
        "scores": [
            [round(score[frozenset((a, b))]["score"], 2) for b in names[:i]]
            for i, a in enumerate(names)
        ],
        "pair": {"names": [pair["a"], pair["b"]], "standout": pair["standout"]},
    }


def demo():
    text = (WEB / "src" / "tools" / "examples.ts").read_text(encoding="utf8")
    pairs = re.findall(r'language: "(\w+)", text: `(.*?)`', text[text.index("CROSS") :], re.DOTALL)
    a, b = (
        {
            "name": name,
            "submittedAt": None,
            "files": [{"path": f"{name.lower()}.{ENDING[lang]}", "text": code}],
        }
        for name, (lang, code) in zip("AB", pairs, strict=True)
    )
    return json.loads(web.compare_pair(json.dumps({"a": a, "b": b, "starter": []})))


def build():
    program = normalise(CODE, "python")
    ready = prepare(program)
    return {
        "code": CODE,
        "tree": list(tree(program.root)),
        "tokens": [t.kind for t in ready.tokens],
        "pieces": len(ready.kgrams),
        "fingerprints": [f"{h:x}"[-8:] for h in sorted(ready.fingerprints)],
        "demo": demo(),
        "ideas": ideas(),
        "class": sample_class(),
    }


if __name__ == "__main__":
    text = json.dumps(build(), ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(text + "\n", encoding="utf8", newline="\n")
    print(OUT.name, "written")
