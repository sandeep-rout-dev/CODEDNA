"""The browser gives us flat arrays instead of a tree; the engine must not notice."""

import pytest
from newer_samples import NEWER, WIDE
from samples import SAMPLES as OLDER

from codedna import SourceError, normalise, parsing
from codedna.browser_parser import build_tree
from codedna.native_parser import parse_tree as native_parse_tree

SAMPLES = {**{task: {**OLDER[task], **NEWER.get(task, {})} for task in OLDER}, "wide": WIDE}
CASES = [(task, language) for task, by_language in SAMPLES.items() for language in by_language]


def flatten_native(source, language):
    """What the JavaScript side sends: node names, 10 integers per node, and the error flag."""
    data = source.encode("utf8")
    tree = native_parse_tree(data, language)
    units = {}  # byte offset -> offset in UTF-16 units
    at = byte = 0
    for char in source:
        units[byte] = at
        byte += len(char.encode("utf8"))
        at += 2 if ord(char) > 0xFFFF else 1
    units[byte] = at
    names, rows = [], []

    def index(name):
        if name not in names:
            names.append(name)
        return names.index(name)

    cursor, depth = tree.walk(), 0
    while True:
        node = cursor.node
        rows.extend([
            index(node.type), units[node.start_byte], units[node.end_byte],
            *node.start_point, *node.end_point,
            index(cursor.field_name) if cursor.field_name else -1, int(node.is_named), depth,
        ])  # fmt: skip
        if cursor.goto_first_child():
            depth += 1
            continue
        while not cursor.goto_next_sibling():
            if not cursor.goto_parent():
                return names, rows, tree.root_node.has_error
            depth -= 1


def rebuilt_parse_tree(data, language):
    names, rows, error = flatten_native(data.decode("utf8"), language)
    return build_tree(names, rows, data, error)


def dna(program):
    return (
        [(t.kind, t.start_line, t.end_line) if hasattr(t, "start_line") else t
         for t in program.tokens],
        program.names, program.messages, program.comments, program.loops, program.has_errors,
    )  # fmt: skip


@pytest.mark.parametrize(("task", "language"), CASES)
def test_rebuilt_tree_gives_the_same_dna(task, language, monkeypatch):
    source = SAMPLES[task][language]
    expected = dna(normalise(source, language))
    monkeypatch.setattr(parsing, "parse_tree", rebuilt_parse_tree)
    assert dna(normalise(source, language)) == expected


def test_syntax_errors_are_still_reported(monkeypatch):
    monkeypatch.setattr(parsing, "parse_tree", rebuilt_parse_tree)
    assert normalise("int main( { return 0; }\n", "c").has_errors
    assert not normalise("int main() { return 0; }\n", "c").has_errors


def test_offsets_after_accents_and_emoji():
    tree = rebuilt_parse_tree("# café 😀\nname = 'ü'\n".encode(), "python")
    assert [leaf[0].decode() for leaf in parsing.leaves(tree)] == ["name", "=", "'", "ü", "'"]


def test_too_deep_is_still_refused(monkeypatch):
    monkeypatch.setattr(parsing, "parse_tree", rebuilt_parse_tree)
    with pytest.raises(SourceError, match="deeply nested"):
        parsing.parse("x = " + "(" * 600 + "1" + ")" * 600, "python")


def test_an_empty_file_parses(monkeypatch):
    monkeypatch.setattr(parsing, "parse_tree", rebuilt_parse_tree)
    assert not normalise("", "python").has_errors
