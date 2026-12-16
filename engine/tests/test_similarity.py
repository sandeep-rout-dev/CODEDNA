"""Combined score and matching regions."""

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from samples import SAMPLES

from codedna import compare, normalise, prepare

ORIGINAL = """def stats(values):
    total = 0
    count = 0
    for v in values:
        total += v
        count += 1
    biggest = max(values)
    smallest = min(values)
    mean = total / count
    spread = biggest - smallest
    print(mean)
    print(spread)
    return mean, spread
"""

# Renamed, statements swapped, for -> while, dead code added.
DISGUISED = """def summarise(data):
    s = 0
    unused = 42
    n = 0
    i = 0
    while i < len(data):
        item = data[i]
        n += 1
        s = s + item
        i += 1
    lo = min(data)
    hi = max(data)
    if False:
        print("debug")
    avg = s / n
    rng = hi - lo
    print(avg)
    print(rng)
    return avg, rng
"""

# The same task solved independently.
INDEPENDENT = """def stats(values):
    mean = sum(values) / len(values)
    spread = max(values) - min(values)
    print(mean)
    print(spread)
    return mean, spread
"""


def score(a, b, la="python", lb="python"):
    return compare(prepare(normalise(a, la)), prepare(normalise(b, lb)))


def test_identical_files_score_one():
    result = score(ORIGINAL, ORIGINAL)
    assert result.score == pytest.approx(1.0)
    assert all(v == pytest.approx(1.0) for v in result.signals.values())


def test_disguised_copy_scores_high():
    assert score(ORIGINAL, DISGUISED).score >= 0.8


def test_independent_solution_scores_well_below_the_disguised_copy():
    assert score(ORIGINAL, INDEPENDENT).score <= score(ORIGINAL, DISGUISED).score - 0.3


def test_structure_signal_beats_tiling_when_statements_are_reordered():
    result = score(ORIGINAL, DISGUISED)
    assert result.signals["structure"] > result.signals["tiling"]


def test_empty_programs_score_zero_without_crashing():
    assert score("", "").score == 0
    assert score("", ORIGINAL).score == 0


def test_cross_language_copy_scores_high_and_different_algorithms_low():
    gcd = SAMPLES["gcd"]
    same = score(gcd["c"], gcd["python"], "c", "python").score
    other = score(gcd["c"], SAMPLES["bubble"]["python"], "c", "python").score
    assert same >= 0.8 and other <= 0.4


def test_weights_are_explained_and_sum_to_one():
    result = score(ORIGINAL, DISGUISED)
    assert sum(result.weights.values()) == pytest.approx(1)
    expected = sum(result.weights[k] * result.signals[k] for k in result.weights)
    assert result.structural == pytest.approx(expected)


def test_regions_point_at_real_lines_in_both_files():
    a, b = SAMPLES["search"]["c"], SAMPLES["search"]["python"]
    result = score(a, b, "c", "python")
    assert result.regions
    for region in result.regions:
        assert 1 <= region.a_lines[0] <= region.a_lines[1] <= a.count("\n") + 1
        assert 1 <= region.b_lines[0] <= region.b_lines[1] <= b.count("\n") + 1
    biggest = max(result.regions, key=lambda r: r.size)
    assert biggest.a_lines[0] <= 4 and biggest.a_lines[1] >= 8  # the while loop


def test_swapping_arguments_swaps_regions_but_not_the_score():
    a, b = SAMPLES["search"]["c"], SAMPLES["search"]["python"]
    ab, ba = score(a, b, "c", "python"), score(b, a, "python", "c")
    assert ab.score == ba.score
    assert sorted((r.a_lines, r.b_lines) for r in ab.regions) == sorted(
        (r.b_lines, r.a_lines) for r in ba.regions)


CASES = [(alg, lang) for alg in SAMPLES for lang in SAMPLES[alg]]


@settings(max_examples=40, deadline=None)
@given(x=st.sampled_from(CASES), y=st.sampled_from(CASES))
def test_score_is_symmetric_and_bounded(x, y):
    a, b = (prepare(normalise(SAMPLES[alg][lang], lang)) for alg, lang in (x, y))
    first, second = compare(a, b), compare(b, a)
    assert 0 <= first.score <= 1 and first.score == second.score


# ---- size: short programs must still compare sensibly (benchmark finding) ----------

TINY = ['print("hi")\n', 'x = g(1)\nprint(x)\n', "def f(a):\n    return a + 1\n",
        'for i in range(3):\n    print("Welcome")\n']  # fmt: skip


@pytest.mark.parametrize("src", TINY + [ORIGINAL, DISGUISED])
def test_a_program_compared_with_itself_scores_one_whatever_its_size(src):
    assert score(src, src).score == pytest.approx(1.0)


def test_tiny_programs_that_differ_score_below_identical_ones():
    assert score(TINY[1], TINY[2]).score < 0.5


@settings(max_examples=30, deadline=None)
@given(x=st.sampled_from(CASES))
def test_every_sample_scores_one_against_itself(x):
    p = prepare(normalise(SAMPLES[x[0]][x[1]], x[1]))
    assert compare(p, p).score == pytest.approx(1.0)


TOP_LEVEL = """values = [int(x) for x in input().split()]
total = 0

def only_mine(word):
    letters = {}
    for letter in word:
        letters[letter] = letters.get(letter, 0) + 1
    return sorted(letters, key=letters.get)

for v in values:
    if v > 10:
        total += v * 2
print(total / len(values))
"""
PLAIN = """numbers = [int(x) for x in input().split()]
acc = 0
for n in numbers:
    if n > 10:
        acc += n * 2
print(acc / len(numbers))
"""


def covered(region, side):
    spans = region.a_spans if side == "a" else region.b_spans
    return {line for first, last in spans for line in range(first, last + 1)}


def sequences(a, b):
    return [r for r in compare(a, b).regions if r.kind == "sequence"]


def test_regions_leave_out_code_between_matching_lines():
    regions = sequences(prepare(normalise(TOP_LEVEL, "python")), prepare(normalise(PLAIN, "python")))
    mine = set().union(*(covered(r, "a") for r in regions))
    assert {1, 2, 10, 11, 12, 13} <= mine
    assert not mine & {4, 5, 6, 7, 8}
    for r in regions:
        assert r.a_lines == (r.a_spans[0][0], r.a_spans[-1][1])


def test_regions_leave_out_starter_code():
    starter = TOP_LEVEL[TOP_LEVEL.index("def only") : TOP_LEVEL.index("for v in")]
    a = prepare(normalise(TOP_LEVEL, "python", [starter]))
    b = prepare(normalise(PLAIN, "python", [starter]))
    assert not set().union(*(covered(r, "a") for r in sequences(a, b))) & {4, 5, 6, 7, 8}


def test_a_program_matches_itself_on_every_line_of_code():
    code = "for i in range(9):\n    print(i)\n\n    total = {}\n    total[i] = [i] * 3\n"
    same = prepare(normalise(code, "python"))
    assert set().union(*(covered(r, "a") for r in sequences(same, same))) == {1, 2, 4, 5}
