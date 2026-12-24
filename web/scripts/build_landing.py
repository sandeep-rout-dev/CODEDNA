"""Work out what the landing page shows of the engine, so that none of it is made up.

python web/scripts/build_landing.py
"""

import json
import re
import sys
from itertools import combinations
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(WEB.parent / "engine"))

from codedna import native_parser, web
from codedna.pipeline import normalise
from codedna.similarity import prepare

OUT = WEB / "src" / "pages" / "landing.json"
CODE = "best = marks[0]\nfor m in marks:\n    if m > best:\n        best = m\n"
ENDING = {"python": "py", "javascript": "js"}  # the others end in their own name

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

# The program on the first screen, with the visitor's own name in it. The page says that the engine
# reads the same tokens in all five languages, whatever the name is: `tiny` checks it.
TINY = {
    "C": "int you = 0;\nwhile (you < 10) {\n    you = you + 1;\n}",
    "C++": "int you = 0;\nwhile (you < 10) {\n    you = you + 1;\n}",
    "Java": "int you = 0;\nwhile (you < 10) {\n    you = you + 1;\n}",
    "JavaScript": "let you = 0;\nwhile (you < 10) {\n    you = you + 1;\n}",
    "Python": "you = 0\nwhile you < 10:\n    you = you + 1",
}
AROUND = {  # what each language wants around a few lines before it takes them as a program
    "C": ("int main() {", "}"),
    "C++": ("int main() {", "}"),
    "Java": ("class A { static void main() {", "}}"),
}
SIGN = {"ASSIGN": "=", "LOOP": "while", "CMP": "<", "ADD": "+", "{": "{", "}": "}"}
NAMES = ["x1", "_7of9", "a_much_longer_name", "José", "Müller", "संदीप", "محمد", "李小龙", "Ольга"]
# Words that the grammars only know as a pattern, or that stand for a value
MORE_WORDS = """NULL TRUE FALSE None True False undefined NaN Infinity nullptr_t max_align_t size_t ssize_t
ptrdiff_t charptr_t intptr_t uintptr_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t
char8_t char16_t char32_t wchar_t string vector String Integer Object Array Math self cls"""


def tree(node, depth=0):
    yield [depth, node.kind, node.text or ""]
    for child in node.children:
        yield from tree(child, depth + 1)


def find(node, kind):
    if node.kind == kind:
        return node
    return next((f for f in (find(child, kind) for child in node.children) if f), None)


def in_order(node):
    """The tokens, as the engine puts them in a row, each with the part of the tree it comes from."""
    if node.kind == "BLOCK":
        yield "{", node
    elif node.kind != "PROGRAM":
        yield node.kind, node
    for child in node.children:
        yield from in_order(child)
    if node.kind == "BLOCK":
        yield "}", node


def around(name):
    before, after = AROUND.get(name, ("", ""))
    return {"C++": "cpp"}.get(name, name.lower()), before + TINY[name] + after


def kinds(name, you):
    """The tokens of one version of the small program, with this name in it."""
    language, code = around(name)
    return [t.kind for t in prepare(normalise(code.replace("you", you), language)).tokens]


def taken():
    """The words that can't be a name in every language: the page adds a _ to them.

    It tries every word that the five grammars or the engine's own source mention."""
    words = set(MORE_WORDS.split())
    for name in TINY:
        grammar = native_parser._language(around(name)[0])
        words |= {grammar.node_kind_for_id(i) for i in range(grammar.node_kind_count)}
    for source in (WEB.parent / "engine" / "codedna").glob("*.py"):
        words |= set(re.findall(r"\w+", source.read_text(encoding="utf8")))
    words = {w for w in words if w and re.fullmatch(r"[^\W\d]\w*", w)}
    tokens = {name: kinds(name, "you") for name in TINY}

    def wrong(word):
        return any(kinds(name, word) != tokens[name] for name in TINY)

    found = sorted(filter(wrong, words))
    assert not any(wrong(f"{word}_") for word in found), "A _ is not enough"
    return found


def pieces_of(name):
    """One version of the small program, cut up: each piece of text with the number of its token."""
    before, _ = AROUND.get(name, ("", ""))
    language, code = around(name)
    tokens = kinds(name, "you")
    assert all(kinds(name, you) == tokens for you in NAMES), f"A name matters in {name}"
    found = list(in_order(normalise(code, language).root))
    assert [kind for kind, _ in found] == tokens
    signs = {}  # where in the code the sign or the word of each token stands
    for i, (kind, node) in enumerate(found):
        text = SIGN.get(kind, node.text)
        at = (code.rfind if kind == "}" else code.find)(text, node.start_byte, node.end_byte)
        if at >= 0:  # Python writes no brackets
            signs[at] = [text, i]
    pieces, at = [], len(before)
    for start in sorted(signs):
        if start > at:
            pieces.append([code[at:start], None])
        pieces.append(signs[start])
        at = start + len(signs[start][0])
    end = len(before) + len(TINY[name])
    return pieces + ([[code[at:end], None]] if end > at else []), tokens


def tiny():
    """The small program in five languages, after checking that the engine reads them all alike."""
    read = {name: pieces_of(name) for name in TINY}
    assert len({str(tokens) for _, tokens in read.values()}) == 1, "Not the same in every language"
    for name, (pieces, _) in read.items():
        assert "".join(text for text, _ in pieces) == TINY[name]
    root = normalise(TINY["Python"], "python").root
    scores = {
        compare(one, other)["score"]
        for one, other in combinations([around(name) for name in TINY], 2)
    }
    assert len(scores) == 1, "Not the same score for every two languages"
    return {
        "score": scores.pop(),
        "tokens": read["Python"][1],
        "code": {name: pieces for name, (pieces, _) in read.items()},
        "tree": list(tree(root)),
        "taken": taken(),
    }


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


def compare(*pair):
    """What the engine says of two programs, each given as its language and its code."""
    a, b = (
        {
            "name": name,
            "submittedAt": None,
            "files": [{"path": f"{name.lower()}.{ENDING.get(lang, lang)}", "text": code}],
        }
        for name, (lang, code) in zip("AB", pair, strict=True)
    )
    return json.loads(web.compare_pair(json.dumps({"a": a, "b": b, "starter": []})))


def demo():
    text = (WEB / "src" / "tools" / "examples.ts").read_text(encoding="utf8")
    return compare(
        *re.findall(r'language: "(\w+)", text: `(.*?)`', text[text.index("CROSS") :], re.DOTALL)
    )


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
        "tiny": tiny(),
        "class": sample_class(),
    }


if __name__ == "__main__":
    text = json.dumps(build(), ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(text + "\n", encoding="utf8", newline="\n")
    print(OUT.name, "written")
