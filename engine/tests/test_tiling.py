"""Greedy String Tiling."""

import pytest
from hypothesis import given
from hypothesis import strategies as st

from codedna.tiling import greedy_string_tiling


def longest_unmarked_common_run(a, b, ma, mb):
    best = 0
    prev = [0] * (len(b) + 1)
    for i in range(1, len(a) + 1):
        cur = [0] * (len(b) + 1)
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1] and not ma[i - 1] and not mb[j - 1]:
                cur[j] = prev[j - 1] + 1
                best = max(best, cur[j])
        prev = cur
    return best


def check_tiles(a, b, tiles, mml, ma=None, mb=None):
    ma = list(ma or [False] * len(a))
    mb = list(mb or [False] * len(b))
    for t in tiles:
        assert t.length >= mml
        assert a[t.a : t.a + t.length] == b[t.b : t.b + t.length]
        for i in range(t.length):
            assert not ma[t.a + i] and not mb[t.b + i], "tiles overlap or reuse pre-marked tokens"
            ma[t.a + i] = mb[t.b + i] = True
    assert longest_unmarked_common_run(a, b, ma, mb) < mml, "a long match was left untiled"


small = st.lists(st.integers(0, 3), max_size=45)


@given(a=small, b=small, mml=st.integers(1, 6))
def test_tiles_are_valid_disjoint_and_complete(a, b, mml):
    check_tiles(a, b, greedy_string_tiling(a, b, mml), mml)


@given(
    a=small, b=small, mml=st.integers(1, 6),
    pre_a=st.lists(st.booleans(), max_size=45), pre_b=st.lists(st.booleans(), max_size=45),
)  # fmt: skip
def test_pre_marked_tokens_are_never_tiled(a, b, mml, pre_a, pre_b):
    ma = (pre_a + [False] * len(a))[: len(a)]
    mb = (pre_b + [False] * len(b))[: len(b)]
    tiles = greedy_string_tiling(a, b, mml, marked_a=ma, marked_b=mb)
    check_tiles(a, b, tiles, mml, ma, mb)


@given(seq=st.lists(st.integers(0, 50), min_size=1, max_size=200))
def test_identical_sequences_are_fully_covered(seq):
    tiles = greedy_string_tiling(seq, list(seq), 1)
    assert sum(t.length for t in tiles) == len(seq)


def test_moved_block_is_still_found():
    one, two, three = list(range(20)), list(range(20, 40)), list(range(40, 60))
    tiles = greedy_string_tiling(one + two + three, three + one + two, 10)
    assert sorted(t.length for t in tiles) == [20, 40]


def test_longest_match_wins():
    a = [1, 2, 3, 4, 5, 6, 9, 1, 2, 3]
    b = [1, 2, 3, 4, 5, 6]
    assert [(t.a, t.b, t.length) for t in greedy_string_tiling(a, b, 3)] == [(0, 0, 6)]


def test_minimum_length_must_be_positive():
    with pytest.raises(ValueError):
        greedy_string_tiling([1], [1], 0)


def test_long_inputs_finish_quickly():
    import random
    import time

    rng = random.Random(4)
    a = [rng.randrange(12) for _ in range(4000)]
    b = a[1000:3000] + [rng.randrange(12) for _ in range(2000)]
    start = time.perf_counter()
    tiles = greedy_string_tiling(a, b, 12)
    assert time.perf_counter() - start < 3
    assert max(t.length for t in tiles) >= 2000
