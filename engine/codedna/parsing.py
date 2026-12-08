"""Thin wrapper around tree-sitter: language detection, limits and parsing."""

from functools import cache
from pathlib import PurePath

import tree_sitter_c
import tree_sitter_cpp
import tree_sitter_java
import tree_sitter_javascript
import tree_sitter_python
from tree_sitter import Language, Parser

MAX_BYTES = 1_000_000
MAX_DEPTH = 500

GRAMMARS = {
    "c": tree_sitter_c,
    "cpp": tree_sitter_cpp,
    "java": tree_sitter_java,
    "javascript": tree_sitter_javascript,
    "python": tree_sitter_python,
}

EXTENSIONS = {
    "c": "c", "h": "cpp", "cc": "cpp", "cpp": "cpp", "cxx": "cpp", "hh": "cpp", "hpp": "cpp",
    "java": "java", "js": "javascript", "mjs": "javascript", "cjs": "javascript",
    "jsx": "javascript", "py": "python",
}  # fmt: skip


class SourceError(ValueError):
    """The source cannot be analysed; the message is safe to show to a user."""


def detect_language(filename):
    return EXTENSIONS.get(PurePath(filename).suffix.lower().lstrip("."))


@cache
def _language(name):
    return Language(GRAMMARS[name].language())


def parse(source, language):
    """Return the tree-sitter tree, or raise SourceError."""
    if language not in GRAMMARS:
        raise SourceError(f"Unsupported language: {language}")
    data = source.encode("utf8", "replace")
    if len(data) > MAX_BYTES:
        raise SourceError(f"File is too large (limit {MAX_BYTES:,} bytes)")
    tree = Parser(_language(language)).parse(data)
    _check_depth(tree)
    return tree


def _check_depth(tree):
    cursor = tree.walk()
    depth = 0
    while True:
        if cursor.goto_first_child():
            depth += 1
            if depth > MAX_DEPTH:
                raise SourceError("Code is too deeply nested to analyse")
            continue
        while not cursor.goto_next_sibling():
            if not cursor.goto_parent():
                return
            depth -= 1


def leaves(tree):
    """All non-comment leaf tokens as (text, start_byte, end_byte), in source order."""
    out, stack = [], [tree.root_node]
    while stack:
        node = stack.pop()
        if "comment" in node.type:
            continue
        if node.child_count:
            stack.extend(reversed(node.children))
        elif node.end_byte > node.start_byte:
            out.append((node.text, node.start_byte, node.end_byte))
    return out
