"""Generating test inputs from a small specification."""

import pytest
from hypothesis import given
from hypothesis import strategies as st

from codedna.inputs import SpecError, generate, parse_spec

SPEC = """
n: int 1..20
xs: int[n] -50..50
name: word 1..6
"""


def check(text):
    lines = text.splitlines()
    n = int(lines[0])
    xs = list(map(int, lines[1].split()))
    assert 1 <= n <= 20 and len(xs) == n and all(-50 <= x <= 50 for x in xs)
    assert 1 <= len(lines[2]) <= 6 and lines[2].isalpha() and lines[2].islower()


@given(seed=st.integers(0, 10_000), count=st.integers(1, 15))
def test_every_generated_input_obeys_the_spec(seed, count):
    for text in generate(SPEC, count, seed=seed):
        check(text)


def test_same_seed_gives_the_same_inputs():
    assert generate(SPEC, 10, seed=3) == generate(SPEC, 10, seed=3)
    assert generate(SPEC, 10, seed=3) != generate(SPEC, 10, seed=4)


def test_edge_cases_come_first():
    smallest, largest = generate(SPEC, 2, seed=0)
    assert smallest.splitlines()[:2] == ["1", "-50"]
    assert largest.splitlines()[0] == "20" and largest.splitlines()[1] == " ".join(["50"] * 20)


def test_inputs_end_with_a_newline():
    assert all(t.endswith("\n") for t in generate(SPEC, 5, seed=1))


@pytest.mark.parametrize("bad", [
    "n: int 5..1", "n: float 1..2", "xs: int[m] 1..2", "n int 1..2", "n: int 1..2\nn: int 1..2",
    "n: int 1..99999999999", "xs: int[n] 1..2\nn: int 1..3",
])  # fmt: skip
def test_bad_specs_are_rejected_with_a_message(bad):
    with pytest.raises(SpecError):
        parse_spec(bad)


def test_huge_inputs_are_refused():
    with pytest.raises(SpecError, match="large"):
        parse_spec("n: int 1..10000000\nxs: int[n] 1..2")
