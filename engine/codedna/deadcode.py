"""Remove code that has no effect, and record what was removed. When unsure, keep it.

The record matters: code with no effect (`unused = 42`, `if False:`) is a common way to
disguise a copy, so Phase 3 reports it as evidence for a person to look at.
"""

from collections import Counter
from dataclasses import dataclass

from .ir import Node

JUMPS = {"RETURN", "BREAK", "CONTINUE", "THROW", "GOTO"}
PURE = {"VAR", "LIT", "ADD", "SUB", "MUL", "CMP", "EQ", "LOGIC", "NOT", "COLL", "LEN"}
FALSE, TRUE = {"0", "false", "False"}, {"1", "true", "True"}


@dataclass(frozen=True, slots=True)
class Removed:
    start_line: int
    end_line: int
    reason: str  # "unreachable", "constant condition" or "unused value"


def strip_dead_code(root: Node) -> list[Removed]:
    """Simplify `root` in place; return what was removed, outermost pieces only."""
    removed: list[Removed] = []
    _simplify(root, removed)
    while _drop_unused(root, removed):
        pass
    return _outermost(removed)


def _record(removed, node, reason):
    removed.append(Removed(node.start_line, node.end_line, reason))


def _outermost(removed):
    spans = sorted(set(removed), key=lambda r: (r.start_line, -r.end_line))
    kept = []
    for r in spans:
        if kept and kept[-1].start_line <= r.start_line and r.end_line <= kept[-1].end_line:
            continue  # inside a bigger piece already reported
        kept.append(r)
    return kept


def _simplify(node, removed):
    for child in node.children:
        _simplify(child, removed)
    if node.kind in ("PROGRAM", "BLOCK"):
        resolved = [n for c in node.children for n in _resolve(c, removed)]
        node.children = _reachable(resolved, removed)


def _resolve(node, removed):
    """Replace a statement whose condition is constant by the code that really runs."""
    if node.kind not in ("IF", "LOOP") or node.children[0].kind != "LIT":
        return [node]
    value, blocks = node.children[0].text, node.children[1:]
    if node.kind == "LOOP":
        if value in FALSE and node.text != "do":
            _record(removed, node, "constant condition")
            return []
        return [node]
    if value not in TRUE | FALSE:
        return [node]
    taken = 0 if value in TRUE else 1
    skipped = [b for i, b in enumerate(blocks) if i != taken]
    if any(b.children for b in skipped):
        _record(removed, node, "constant condition")
    return blocks[taken].children if taken < len(blocks) else []


def _reachable(statements, removed):
    for i, statement in enumerate(statements):
        if statement.kind in JUMPS:
            rest = statements[i + 1 :]
            if any(n.kind == "LABEL" for s in rest for n in s.walk()):
                return statements
            kept = [s for s in rest if s.kind == "FUNC" or s.pinned]
            for s in rest:
                if not any(s is k for k in kept):
                    _record(removed, s, "unreachable")
            return statements[: i + 1] + kept
    return statements


def _drop_unused(root, removed):
    """Drop side-effect-free assignments to variables that nothing else reads."""
    mentions = Counter(n.text for n in root.walk() if n.kind in ("VAR", "PARAM", "FIELD"))
    own = Counter()  # mentions of x inside plain assignments to x: x = 0, x = x + 1
    candidates = []
    for parent in root.walk():
        if parent.kind not in ("PROGRAM", "BLOCK"):
            continue
        for s in parent.children:
            if s.kind != "ASSIGN" or s.text == "ref" or s.children[0].kind != "VAR":
                continue
            name = s.children[0].text
            own[name] += sum(n.kind == "VAR" and n.text == name for n in s.walk())
            if name and all(n.kind in PURE for c in s.children for n in c.walk()):
                candidates.append((parent, s, name))
    dropped = False
    for parent, statement, name in candidates:
        if mentions[name] == own[name]:
            parent.children = [c for c in parent.children if c is not statement]
            _record(removed, statement, "unused value")
            dropped = True
    return dropped
