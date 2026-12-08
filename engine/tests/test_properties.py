"""Properties that must hold for generated input, not just chosen examples."""

import keyword
import re

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from samples import SAMPLES

from codedna import normalise

LANGS = ["c", "cpp", "java", "python", "javascript"]
COMMENT = {"python": "# {}\n"}
names = st.from_regex(r"zz[a-z0-9_]{0,8}", fullmatch=True).filter(lambda s: not keyword.iskeyword(s))
CASES = [(alg, lang) for alg in SAMPLES for lang in LANGS]


def dna(src, lang):
    return str(normalise(src, lang).root)


@given(case=st.sampled_from(CASES), new=st.lists(names, min_size=12, max_size=12, unique=True))
def test_renaming_variables_never_changes_dna(case, new):
    alg, lang = case
    src = SAMPLES[alg][lang]
    targets = ["a", "b", "t", "x", "y", "n", "i", "j", "lo", "hi", "mid", "key"]
    renamed = src
    for old, fresh in zip(targets, new):
        # Skip %d-style format letters, includes and member names by requiring whole words.
        renamed = re.sub(rf"(?<![%.\\\w]){old}(?!\w)", fresh, renamed)
    assert dna(renamed, lang) == dna(src, lang)


@given(case=st.sampled_from(CASES), text=st.text("abc xyz()", max_size=30),
       where=st.integers(0, 100))
def test_comments_and_blank_lines_never_change_dna(case, text, where):
    alg, lang = case
    lines = SAMPLES[alg][lang].splitlines(keepends=True)
    comment = COMMENT.get(lang, "// {}\n").format(text)
    at = where % (len(lines) + 1)
    assert dna("".join(lines[:at] + [comment, "\n"] + lines[at:]), lang) == dna("".join(lines), lang)


@pytest.mark.parametrize("lang", LANGS)
@settings(max_examples=150, deadline=None)
@given(text=st.one_of(st.text(max_size=120),
                      st.lists(st.sampled_from(
                          ["if", "else", "for", "while", "(", ")", "{", "}", "[", "]", ":", ";", ",", "=", "==", "+", "++", "<", "<<", ">>", "x", "y", "1", "def", "return", "switch", "case", "break", "class", "int", "cin", "cout", "range", "in", "lambda", "new", ".", "\n", '"', "`"]
                      ), max_size=40).map(" ".join)))
def test_garbage_never_crashes(lang, text):
    program = normalise(text, lang)
    last = text.encode("utf8", "replace").count(b"\n") + 1
    assert all(1 <= t.start_line <= t.end_line <= last for t in program.tokens)


@given(case=st.sampled_from(CASES))
def test_a_file_used_as_its_own_template_vanishes(case):
    alg, lang = case
    src = SAMPLES[alg][lang]
    assert normalise(src, lang, templates=[src]).tokens == []
