"""The benchmark is only as good as its metrics: check them against brute force."""

import sys
from itertools import product
from pathlib import Path

import pytest
from hypothesis import given
from hypothesis import strategies as st

sys.path.insert(0, str(Path(__file__).parent))
from metrics import auc, average_precision, best_threshold, prf

scores = st.lists(st.sampled_from([0.0, 0.1, 0.25, 0.5, 0.5, 0.9, 1.0]), min_size=1, max_size=12)


def brute_auc(pos, neg):
    wins = sum(1.0 if p > n else 0.5 if p == n else 0.0 for p, n in product(pos, neg))
    return wins / (len(pos) * len(neg))


@given(pos=scores, neg=scores)
def test_auc_matches_pairwise_definition(pos, neg):
    assert auc(pos, neg) == pytest.approx(brute_auc(pos, neg))


def test_auc_extremes():
    assert auc([0.9, 0.8], [0.1, 0.2]) == 1.0
    assert auc([0.1], [0.9]) == 0.0


def test_prf_counts():
    p, r, f = prf([0.9, 0.8, 0.3, 0.6], [1, 1, 1, 0], threshold=0.5)
    assert (p, r) == (pytest.approx(2 / 3), pytest.approx(2 / 3)) and f == pytest.approx(2 / 3)


def test_prf_with_nothing_flagged_is_zero_not_an_error():
    assert prf([0.1, 0.2], [1, 0], threshold=0.9) == (0.0, 0.0, 0.0)


@given(values=st.lists(st.tuples(st.sampled_from([0.0, 0.2, 0.4, 0.6, 0.8, 1.0]),
                                 st.integers(0, 1)), min_size=1, max_size=15))  # fmt: skip
def test_best_threshold_is_at_least_as_good_as_any_observed_score(values):
    s, y = [v for v, _ in values], [label for _, label in values]
    t = best_threshold(s, y)
    best = prf(s, y, t)[2]
    assert all(best >= prf(s, y, c)[2] - 1e-12 for c in set(s))


def test_average_precision_of_a_perfect_ranking_is_one():
    assert average_precision([0.9, 0.8, 0.1], [1, 1, 0]) == pytest.approx(1.0)
    assert average_precision([0.1, 0.8, 0.9], [1, 0, 0]) == pytest.approx(1 / 3)
