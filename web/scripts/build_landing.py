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


def tree(node, depth=0):
    yield [depth, node.kind, node.text or ""]
    for child in node.children:
        yield from tree(child, depth + 1)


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
    found = json.loads(web.compare_pair(json.dumps({"a": a, "b": b, "starter": []})))
    return {"score": found["score"], "signals": found["signals"]}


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
    }


if __name__ == "__main__":
    text = json.dumps(build(), ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(text + "\n", encoding="utf8", newline="\n")
    print(OUT.name, "written")
