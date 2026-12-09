"""source text -> syntax tree -> IR tree -> cleaned IR tree -> token stream"""

import sys
from collections import Counter
from dataclasses import dataclass, field

from .boilerplate import Coverage, strip_boilerplate
from .deadcode import Removed, strip_dead_code
from .ir import Node, Token, flatten
from .lowering import Lowerer, text
from .parsing import MAX_DEPTH, leaves, parse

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
    tokens: list[Token] = field(init=False)

    def __post_init__(self):
        self.tokens = flatten(self.root)


def normalise(source, language, templates=()):
    """Return the language-neutral DNA of `source`, plus evidence for explanations.

    `templates` are starter-code files in the same language. Raises SourceError when the
    source cannot be analysed; ordinary syntax errors only set `has_errors`.
    """
    tree = parse(source, language)
    root = Lowerer(language).program(tree.root_node)
    if templates:
        given = [leaves(parse(t, language)) for t in templates]
        strip_boilerplate(root, Coverage(leaves(tree), given))
    names = frozenset(
        n.text
        for n in root.walk()
        if n.kind in ("VAR", "PARAM", "FUNC") and n.text and not n.text.startswith("$")
    )
    removed = strip_dead_code(root)
    return Program(
        language, root, tree.root_node.has_error, removed, names, _loop_forms(tree, language)
    )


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
