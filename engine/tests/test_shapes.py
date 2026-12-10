"""Shapes: a fuzzy structural signal that one small change cannot wipe out."""

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from samples import SAMPLES

from codedna import compare, normalise, prepare
from codedna.subtree import index_tree, shape_bag, shape_similarity

BASE = """def f(xs, k):
    total = 0
    for x in xs:
        if x > k:
            total += x * 2
        else:
            total -= 1
    return total
"""
# The same, with one deep expression changed: x * 2 -> x * 2 + k
TWEAKED = BASE.replace("total += x * 2", "total += x * 2 + k")


def shapes(src, lang="python"):
    return shape_bag(index_tree(normalise(src, lang).root))


def test_identical_programs_have_identical_shapes():
    assert shape_similarity(shapes(BASE), shapes(BASE)) == pytest.approx(1.0)


def test_one_small_change_keeps_most_shapes():
    assert shape_similarity(shapes(BASE), shapes(TWEAKED)) >= 0.8


def test_shapes_survive_a_change_that_breaks_exact_structure():
    a, b = prepare(normalise(BASE, "python")), prepare(normalise(TWEAKED, "python"))
    result = compare(a, b)
    assert result.signals["shapes"] > result.signals["structure"]


def test_unrelated_programs_share_few_shapes():
    gcd, bubble = SAMPLES["gcd"]["python"], SAMPLES["bubble"]["python"]
    assert shape_similarity(shapes(gcd), shapes(bubble)) < 0.5


def test_empty_programs_have_no_shapes():
    assert shape_similarity(shapes(""), shapes("")) == 0.0


CASES = [(alg, lang) for alg in SAMPLES for lang in SAMPLES[alg]]


@settings(max_examples=40, deadline=None)
@given(x=st.sampled_from(CASES), y=st.sampled_from(CASES))
def test_shape_similarity_is_symmetric_and_bounded(x, y):
    a, b = (shapes(SAMPLES[alg][lang], lang) for alg, lang in (x, y))
    assert 0 <= shape_similarity(a, b) == shape_similarity(b, a) <= 1
