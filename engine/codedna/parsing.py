"""Thin wrapper around tree-sitter: language detection, limits and parsing."""

import sys
from pathlib import PurePath

from .dialects import DIALECTS, translate

if sys.platform == "emscripten":  # inside a web browser, where the stack is smaller
    from .browser_parser import parse_tree

    MAX_DEPTH = 410
else:
    from .native_parser import parse_tree

    MAX_DEPTH = 500

MAX_BYTES = 1_000_000

LANGUAGES = ("c", "cpp", "java", "javascript", "python", *DIALECTS)

EXTENSIONS = {
    "c": "c", "h": "cpp", "cc": "cpp", "cpp": "cpp", "cxx": "cpp", "hh": "cpp", "hpp": "cpp",
    "java": "java", "js": "javascript", "mjs": "javascript", "cjs": "javascript",
    "jsx": "javascript", "py": "python",
    "ts": "typescript", "mts": "typescript", "cts": "typescript", "tsx": "tsx", "cs": "csharp",
    "go": "go", "php": "php", "kt": "kotlin", "kts": "kotlin",
}  # fmt: skip


class SourceError(ValueError):
    """The source cannot be analysed; the message is safe to show to a user."""


def detect_language(filename):
    return EXTENSIONS.get(PurePath(filename).suffix.lower().lstrip("."))


def parse(source, language):
    """Return the tree-sitter tree (translated, for the languages in dialects.py), or raise
    SourceError."""
    if language not in LANGUAGES:
        raise SourceError(f"Unsupported language: {language}")
    if language == "php" and "<?" not in source and "<" not in source[:1]:
        source = "<?php " + source  # only the code was handed in
    data = source.encode("utf8", "replace")
    if len(data) > MAX_BYTES:
        raise SourceError(f"File is too large (limit {MAX_BYTES:,} bytes)")
    tree = parse_tree(data, language)
    _check_depth(tree)
    return translate(tree, language) if language in DIALECTS else tree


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


def original(tree):
    """The tree as it was parsed, before any translation."""
    return getattr(tree, "original", tree)


def leaves(tree):
    """All non-comment leaf tokens as (text, start_byte, end_byte), in source order."""
    out, stack = [], [original(tree).root_node]
    while stack:
        node = stack.pop()
        if "comment" in node.type:
            continue
        if node.child_count:
            stack.extend(reversed(node.children))
        elif node.end_byte > node.start_byte:
            out.append((node.text, node.start_byte, node.end_byte))
    return out
