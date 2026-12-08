"""The Phase 1 promise: one algorithm gives similar DNA in any language.

difflib is only a neutral measuring stick here. The real engine arrives in Phase 2.
"""

from difflib import SequenceMatcher
from itertools import combinations

import pytest
from samples import SAMPLES

from codedna import normalise

PAIRS = list(combinations(["c", "cpp", "java", "python", "javascript"], 2))


def kinds(algorithm, language):
    return [t.kind for t in normalise(SAMPLES[algorithm][language], language).tokens]


def ratio(a, b):
    return SequenceMatcher(None, a, b, autojunk=False).ratio()


@pytest.mark.parametrize("algorithm", SAMPLES)
@pytest.mark.parametrize("left,right", PAIRS)
def test_same_algorithm_is_very_similar(algorithm, left, right):
    assert ratio(kinds(algorithm, left), kinds(algorithm, right)) >= 0.85


@pytest.mark.parametrize("one,two", list(combinations(SAMPLES, 2)))
def test_different_algorithms_score_below_every_same_algorithm_pair(one, two):
    langs = SAMPLES[one]
    worst_same = min(ratio(kinds(x, a), kinds(x, b)) for x in (one, two) for a, b in PAIRS)
    best_different = max(ratio(kinds(one, a), kinds(two, b)) for a in langs for b in langs)
    assert best_different < worst_same - 0.1
