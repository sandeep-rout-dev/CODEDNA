"""Remove code that has no effect. When unsure, keep it."""

from collections import Counter

from .ir import Node

JUMPS = {"RETURN", "BREAK", "CONTINUE", "THROW", "GOTO"}
PURE = {"VAR", "LIT", "ADD", "SUB", "MUL", "CMP", "EQ", "LOGIC", "NOT", "COLL", "LEN"}
FALSE, TRUE = {"0", "false", "False"}, {"1", "true", "True"}


def strip_dead_code(root: Node) -> None:
    """Simplify `root` in place until nothing more can be removed."""
    _simplify(root)
    while _drop_unused(root):
        pass


def _simplify(node):
    for child in node.children:
        _simplify(child)
    if node.kind in ("PROGRAM", "BLOCK"):
        node.children = _reachable([n for c in node.children for n in _resolve(c)])


def _resolve(node):
    """Replace a statement whose condition is constant by the code that really runs."""
    if node.kind not in ("IF", "LOOP") or node.children[0].kind != "LIT":
        return [node]
    value, blocks = node.children[0].text, node.children[1:]
    if node.kind == "LOOP":
        return [] if value in FALSE and node.text != "do" else [node]
    if value in TRUE:
        return blocks[0].children
    if value in FALSE:
        return blocks[1].children if len(blocks) > 1 else []
    return [node]


def _reachable(statements):
    for i, statement in enumerate(statements):
        if statement.kind in JUMPS:
            rest = statements[i + 1 :]
            if any(n.kind == "LABEL" for s in rest for n in s.walk()):
                return statements
            return statements[: i + 1] + [s for s in rest if s.kind == "FUNC" or s.pinned]
    return statements


def _drop_unused(root):
    """Drop side-effect-free assignments to variables that nothing else reads."""
    mentions = Counter(n.text for n in root.walk() if n.kind in ("VAR", "PARAM", "FIELD"))
    own = Counter()  # mentions of x inside plain assignments to x: x = 0, x = x + 1
    removable = []
    for parent in root.walk():
        if parent.kind not in ("PROGRAM", "BLOCK"):
            continue
        for s in parent.children:
            if s.kind != "ASSIGN" or s.text == "ref" or s.children[0].kind != "VAR":
                continue
            name = s.children[0].text
            own[name] += sum(n.kind == "VAR" and n.text == name for n in s.walk())
            if name and all(n.kind in PURE for c in s.children for n in c.walk()):
                removable.append((parent, s, name))
    removed = False
    for parent, statement, name in removable:
        if mentions[name] == own[name]:
            parent.children = [c for c in parent.children if c is not statement]
            removed = True
    return removed
