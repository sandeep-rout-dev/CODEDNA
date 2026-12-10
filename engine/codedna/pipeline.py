"""source text -> syntax tree -> IR tree -> cleaned IR tree -> token stream"""

import sys
from collections import Counter
from dataclasses import dataclass, field, replace

from .boilerplate import Coverage, strip_boilerplate, strip_structural
from .deadcode import Removed, strip_dead_code
from .ir import Node, Token, flatten
from .lowering import Lowerer, text
from .parsing import MAX_DEPTH, SourceError, detect_language, leaves, parse

# Lowering uses a few Python frames per syntax level; parse() caps the level at MAX_DEPTH.
sys.setrecursionlimit(max(sys.getrecursionlimit(), MAX_DEPTH * 20))

LOOP_FORMS = {
    "while_statement": "while", "do_statement": "do-while", "for_statement": "for",
    "enhanced_for_statement": "for-each", "for_range_loop": "for-each",
    "for_in_statement": "for-each",
}  # fmt: skip


@dataclass
class Program:
    language: str
    root: Node
    has_errors: bool
    removed: list[Removed] = field(default_factory=list)  # code with no effect
    names: frozenset = frozenset()  # identifiers the author chose
    loops: Counter = field(default_factory=Counter)  # loop forms as written
    files: list = field(default_factory=list)  # (name, first line, last line) for projects
    tokens: list[Token] = field(init=False)

    def __post_init__(self):
        self.tokens = flatten(self.root)


def _templates_by_kind(templates, language):
    """Templates are source strings (same language) or (source, language) pairs."""
    pairs = [(t, language) if isinstance(t, str) else tuple(t) for t in templates]
    exact = [src for src, lang in pairs if lang == language]
    return exact, pairs


def normalise(source, language, templates=(), expand_reductions=False):
    """Return the language-neutral DNA of `source`, plus evidence for explanations.

    `templates` is starter code: source strings in the same language, or (source, language)
    pairs for starter code in any language. Same-language starter code is removed token by
    token; any starter code is also removed by shape when a large piece matches.
    `expand_reductions` writes sum/max/min out as loops (off by default; see Lowerer).
    Raises SourceError when the source cannot be analysed; ordinary syntax errors only set
    `has_errors`.
    """
    tree = parse(source, language)
    root = Lowerer(language, expand_reductions).program(tree.root_node)
    exact, pairs = _templates_by_kind(templates, language)
    if pairs:  # by shape first, while the student's tree is still whole
        lowered = [Lowerer(lang, expand_reductions).program(parse(src, lang).root_node)
                   for src, lang in pairs]  # fmt: skip
        strip_structural(root, lowered)
    if exact:
        strip_boilerplate(root, Coverage(leaves(tree), [leaves(parse(t, language)) for t in exact]))
    names = frozenset(
        n.text
        for n in root.walk()
        if n.kind in ("VAR", "PARAM", "FUNC") and n.text and not n.text.startswith("$")
    )
    removed = strip_dead_code(root)
    return Program(
        language, root, tree.root_node.has_error, removed, names, _loop_forms(tree, language)
    )


def normalise_many(files, language=None, templates=(), expand_reductions=False):
    """One submission made of several files (a Java project, C with headers, ...).

    Files are analysed in name order and joined into one program. Their lines are numbered
    one after another; `locate` turns a joined line back into (file name, line).
    Files of unknown type (README, data) are skipped.
    """
    if not files:
        raise ValueError("A submission needs at least one file")
    parts, offset, spans = [], 0, []
    for name in sorted(files):
        lang = language or detect_language(name)
        if lang is None:
            continue
        source = files[name]
        program = normalise(source, lang, templates, expand_reductions)
        _shift(program, offset)
        lines = source.count("\n") + 1
        spans.append((name, offset + 1, offset + lines))
        offset += lines
        parts.append(program)
    if not parts:
        raise SourceError("No supported source files in this submission")
    children = [c for p in parts for c in p.root.children]
    children.sort(key=lambda n: n.kind != "FUNC")  # as in Lowerer.program
    root = Node("PROGRAM", children, "", 0, 0, 1, max(offset, 1))
    return Program(
        language=Counter(p.language for p in parts).most_common(1)[0][0],
        root=root,
        has_errors=any(p.has_errors for p in parts),
        removed=[r for p in parts for r in p.removed],
        names=frozenset().union(*(p.names for p in parts)),
        loops=sum((p.loops for p in parts), Counter()),
        files=spans,
    )


def locate(program, line):
    """(file name, line in that file) for a line of a joined project; (None, line) otherwise."""
    for name, first, last in program.files:
        if first <= line <= last:
            return name, line - first + 1
    return None, line


def _shift(program, offset):
    if not offset:
        return
    for node in program.root.walk():
        node.start_line += offset
        node.end_line += offset
    program.removed = [replace(r, start_line=r.start_line + offset, end_line=r.end_line + offset)
                       for r in program.removed]  # fmt: skip


def _loop_forms(tree, language):
    forms, stack = Counter(), [tree.root_node]
    while stack:
        node = stack.pop()
        form = LOOP_FORMS.get(node.type)
        if form == "for" and language == "python":
            iterated = node.child_by_field_name("right")
            is_range = iterated is not None and text(iterated).startswith("range(")
            form = "for" if is_range else "for-each"
        if form:
            forms[form] += 1
        stack.extend(node.children)
    return forms
