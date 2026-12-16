"""Parse with the native tree-sitter library."""

from functools import cache

import tree_sitter_c
import tree_sitter_cpp
import tree_sitter_java
import tree_sitter_javascript
import tree_sitter_python
from tree_sitter import Language, Parser

GRAMMARS = {
    "c": tree_sitter_c,
    "cpp": tree_sitter_cpp,
    "java": tree_sitter_java,
    "javascript": tree_sitter_javascript,
    "python": tree_sitter_python,
}


@cache
def _language(name):
    return Language(GRAMMARS[name].language())


def parse_tree(data, language):
    return Parser(_language(language)).parse(data)
