"""source text -> syntax tree -> IR tree -> cleaned IR tree -> token stream"""

import sys
from dataclasses import dataclass, field

from .boilerplate import Coverage, strip_boilerplate
from .deadcode import strip_dead_code
from .ir import Node, Token, flatten
from .lowering import Lowerer
from .parsing import MAX_DEPTH, leaves, parse

# Lowering uses a few Python frames per syntax level; parse() caps the level at MAX_DEPTH.
sys.setrecursionlimit(max(sys.getrecursionlimit(), MAX_DEPTH * 20))


@dataclass
class Program:
    language: str
    root: Node
    has_errors: bool
    tokens: list[Token] = field(init=False)

    def __post_init__(self):
        self.tokens = flatten(self.root)


def normalise(source, language, templates=()):
    """Return the language-neutral DNA of `source`.

    `templates` are starter-code files in the same language. Raises SourceError when the
    source cannot be analysed; ordinary syntax errors only set `has_errors`.
    """
    tree = parse(source, language)
    root = Lowerer(language).program(tree.root_node)
    if templates:
        given = [leaves(parse(t, language)) for t in templates]
        strip_boilerplate(root, Coverage(leaves(tree), given))
    strip_dead_code(root)
    return Program(language, root, tree.root_node.has_error)
