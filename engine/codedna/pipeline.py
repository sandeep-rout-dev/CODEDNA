"""source text -> syntax tree -> IR tree -> cleaned IR tree -> token stream"""

import re
import sys
from collections import Counter
from dataclasses import dataclass, field, replace

from .boilerplate import Coverage, strip_boilerplate, strip_structural
from .deadcode import Removed, strip_dead_code
from .ir import Node, Token, flatten
from .lowering import Lowerer, text
from .macros import expand_macros
from .parsing import MAX_DEPTH, SourceError, detect_language, leaves, original, parse
from .restructure import fold_temporaries, inline_functions, recursion_to_loops

# Lowering uses a few Python frames per syntax level; parse() caps the level at MAX_DEPTH.
sys.setrecursionlimit(max(sys.getrecursionlimit(), MAX_DEPTH * 20))

LOOP_FORMS = {
    "while_statement": "while", "do_statement": "do-while", "for_statement": "for",
    "enhanced_for_statement": "for-each", "for_range_loop": "for-each",
    "for_in_statement": "for-each",
}  # fmt: skip


STRINGS = {"string", "string_literal", "template_string"}
NEWER_STRINGS = STRINGS | {  # in the languages of dialects.py
    "interpolated_string_expression", "verbatim_string_literal", "raw_string_literal",
    "interpreted_string_literal", "encapsed_string", "heredoc", "nowdoc", "multiline_string_literal",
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
    expanded: Node | None = None  # the same program with its helper functions expanded
    messages: Counter = field(default_factory=Counter)  # words in string literals
    comments: Counter = field(default_factory=Counter)  # words in comments
    tokens: list[Token] = field(init=False)

    def __post_init__(self):
        self.tokens = flatten(self.root)


def _templates_by_kind(templates, language):
    """Templates are source strings (same language) or (source, language) pairs."""
    pairs = [(t, language) if isinstance(t, str) else tuple(t) for t in templates]
    exact = [src for src, lang in pairs if lang == language]
    return exact, pairs


def _syntax(source, language):
    return parse(expand_macros(source) if language in ("c", "cpp") else source, language)


def _restructure(program, thorough):
    """Add the view with helper functions expanded, so splitting or merging them is visible.

    The program as written is kept as well: comparing both and using the stronger match
    worked better on the development data than either one alone. Folding throwaway
    variables lowered accuracy there, so it only runs in thorough mode.
    """
    if thorough:
        recursion_to_loops(program.root)
    expanded = program.root.copy()
    if inline_functions(expanded):
        program.expanded = expanded
    if thorough:
        fold_temporaries(program.root)
        if program.expanded:
            fold_temporaries(program.expanded)
    program.tokens = flatten(program.root)
    return program


def _words(tree):
    """(words in string literals, words in comments)."""
    messages, comments, stack = Counter(), Counter(), [original(tree).root_node]
    strings = STRINGS if original(tree) is tree else NEWER_STRINGS
    while stack:
        node = stack.pop()
        if "comment" in node.type:
            comments.update(re.findall(r"\w+", text(node).lower()))
        elif node.type in strings:
            messages.update(re.findall(r"\w+", text(node).lower()))
        else:
            stack.extend(node.children)
    return messages, comments


def normalise(source, language, templates=(), thorough=False):
    """Return the language-neutral DNA of `source`, plus evidence for explanations.

    `templates` is starter code: source strings in the same language, or (source, language)
    pairs for starter code in any language. Same-language starter code is removed token by
    token; any starter code is also removed by shape when a large piece matches.
    `thorough` also writes sum/max/min and simple recursion out as loops, and folds
    variables used only once. It catches more disguises but makes honest alternative solutions look alike, so it is off by default.
    Raises SourceError when the source cannot be analysed; ordinary syntax errors only set
    `has_errors`.
    """
    return _restructure(_analyse(source, language, templates, thorough), thorough)


def _analyse(source, language, templates, thorough):
    tree = _syntax(source, language)
    root = Lowerer(language, thorough).program(tree.root_node)
    pairs = _strip_templates(root, tree, language, templates, thorough)
    names = frozenset(
        n.text
        for n in root.walk()
        if n.kind in ("VAR", "PARAM", "FUNC") and n.text and not n.text.startswith("$")
    )
    removed = strip_dead_code(root)
    messages, comments = _words(tree)
    for src, lang in pairs:  # the teacher's own text is not evidence
        given = _words(_syntax(src, lang))
        messages, comments = messages - given[0], comments - given[1]
    return Program(
        language, root, original(tree).root_node.has_error, removed, names, _loop_forms(tree, language),
        messages=messages, comments=comments,
    )  # fmt: skip


def _strip_templates(root, tree, language, templates, thorough):
    """Take starter code out of `root`; returns the (source, language) pairs matched by shape."""
    exact, pairs = _templates_by_kind(templates, language)
    if pairs:  # by shape first, while the student's tree is still whole
        lowered = [Lowerer(lang, thorough).program(_syntax(src, lang).root_node)
                   for src, lang in pairs]  # fmt: skip
        strip_structural(root, lowered)
    if exact:
        strip_boilerplate(root, Coverage(leaves(tree), [leaves(_syntax(t, language)) for t in exact]))
    return pairs


def starter_lines(source, language, templates):
    """(lines that the starter code removes, how many lines hold code), for showing a teacher."""
    tree = _syntax(source, language)
    root = Lowerer(language, False).program(tree.root_node)
    before = _code_lines(root)
    _strip_templates(root, tree, language, templates, False)
    return sorted(before - _code_lines(root)), len(before)


def _code_lines(root):
    return {n.start_line for n in root.walk() if n is not root}


def normalise_many(files, language=None, templates=(), thorough=False):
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
        program = _analyse(source, lang, templates, thorough)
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
    program = Program(
        language=Counter(p.language for p in parts).most_common(1)[0][0],
        root=root,
        has_errors=any(p.has_errors for p in parts),
        removed=[r for p in parts for r in p.removed],
        names=frozenset().union(*(p.names for p in parts)),
        loops=sum((p.loops for p in parts), Counter()),
        files=spans,
        messages=sum((p.messages for p in parts), Counter()),
        comments=sum((p.comments for p in parts), Counter()),
    )
    return _restructure(program, thorough)  # after joining: helpers may be in other files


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
