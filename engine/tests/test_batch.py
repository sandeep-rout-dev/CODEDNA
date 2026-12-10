"""Comparing a whole class through the fingerprint index."""

from samples import SAMPLES
from test_similarity import DISGUISED, INDEPENDENT, ORIGINAL

from codedna import Submission, analyse_batch


def class_of_six():
    return [
        Submission("ana.py", ORIGINAL),
        Submission("ben.py", DISGUISED),
        Submission("cara.py", INDEPENDENT),
        Submission("dev.c", SAMPLES["gcd"]["c"]),
        Submission("eli.java", SAMPLES["bubble"]["java"]),
        Submission("fay.js", SAMPLES["search"]["javascript"]),
    ]


def test_the_copy_is_ranked_first():
    top = analyse_batch(class_of_six()).pairs[0]
    assert {top.a, top.b} == {"ana.py", "ben.py"}


def test_cross_language_copy_is_found():
    subs = [Submission("p.py", SAMPLES["gcd"]["python"]), Submission("q.c", SAMPLES["gcd"]["c"]),
            Submission("r.java", SAMPLES["bubble"]["java"])]  # fmt: skip
    top = analyse_batch(subs).pairs[0]
    assert {top.a, top.b} == {"p.py", "q.c"} and top.comparison.score >= 0.8


def test_classes_within_the_pair_budget_compare_every_pair():
    """Benchmark finding: the index skipped 81% of IR-Plag's plagiarised pairs."""
    result = analyse_batch(class_of_six())
    assert result.total_pairs == result.compared == len(result.pairs) == 15
    assert result.method == "all pairs"


def test_large_classes_use_the_index_and_skip_unrelated_pairs():
    result = analyse_batch(class_of_six(), max_full_pairs=10)
    assert result.method == "fingerprint index"
    assert result.compared < result.total_pairs
    top = result.pairs[0]
    assert {top.a, top.b} == {"ana.py", "ben.py"}


def test_the_index_accepts_a_pair_sharing_one_fingerprint():
    """A heavily disguised copy may share very little; one rare fingerprint is enough."""
    from codedna.batch import DEFAULT_MIN_SHARED

    assert DEFAULT_MIN_SHARED == 1


def test_broken_file_is_reported_not_fatal():
    subs = class_of_six() + [Submission("bad.cob", "IDENTIFICATION DIVISION.")]
    result = analyse_batch(subs)
    assert "bad.cob" in result.failed and result.pairs


def test_code_most_of_the_class_wrote_counts_less():
    shared = "def read_grid(rows):\n    grid = []\n    for r in rows:\n        grid.append(parse(r))\n    return grid\n"
    own = [f"def solve{i}(g):\n    return g[{i}] * {i}\n" for i in range(12)]
    own[1] = own[0]
    subs = [Submission(f"s{i}.py", shared + own[i]) for i in range(12)]  # big enough class
    in_class = next((p.comparison.score for p in analyse_batch(subs, min_shared=1, common_fraction=0.5).pairs
                     if {p.a, p.b} == {"s0.py", "s2.py"}), 0.0)  # skipped pairs score 0
    alone = analyse_batch(subs[:3:2], min_shared=1).pairs[0]
    assert in_class < alone.comparison.score


def test_small_classes_do_not_treat_a_group_as_common_code():
    shared = "def read_grid(rows):\n    grid = []\n    for r in rows:\n        grid.append(parse(r))\n    return grid\n"
    subs = [Submission(f"s{i}.py", shared) for i in range(3)] + [
        Submission("x.c", SAMPLES["gcd"]["c"]), Submission("y.java", SAMPLES["bubble"]["java"])]
    assert analyse_batch(subs).common.kgrams == frozenset()


def test_teacher_template_is_applied_per_language():
    template = "def read_input():\n    data = []\n    for line in open('in.txt'):\n        data.append(int(line))\n    return data\n"
    subs = [Submission("x.py", template + "print(sum(read_input()))\n"),
            Submission("y.py", template + "print(max(read_input()) * 2)\n")]  # fmt: skip
    with_template = analyse_batch(subs, templates={"python": [template]}, min_shared=1)
    without = analyse_batch(subs, min_shared=1)
    best = with_template.pairs[0].comparison.score if with_template.pairs else 0
    assert best < without.pairs[0].comparison.score


def test_identical_tiny_submissions_are_still_compared():
    tiny = 'print("Welcome to Java")\nprint("Welcome to Java")\n'
    subs = [Submission("a.py", tiny), Submission("b.py", tiny),
            Submission("c.c", SAMPLES["gcd"]["c"])]  # fmt: skip
    pair = analyse_batch(subs).pairs[0]
    assert {pair.a, pair.b} == {"a.py", "b.py"} and pair.comparison.score == 1.0


def test_common_code_filter_is_off_unless_asked_for():
    """Benchmark finding: on ConPlag, IR-Plag and Java/C++ it lowered AUC every time."""
    shared = "def read_grid(rows):\n    grid = []\n    for r in rows:\n        grid.append(parse(r))\n    return grid\n"
    subs = [Submission(f"s{i}.py", shared + f"x = {i}\n") for i in range(12)]
    assert analyse_batch(subs).common.kgrams == frozenset()
    assert analyse_batch(subs, common_fraction=0.5).common.kgrams


def test_parallel_and_serial_runs_give_identical_results():
    subs = class_of_six() + [Submission(f"extra{i}.py", ORIGINAL.replace("total", f"t{i}"))
                             for i in range(4)]  # fmt: skip
    serial = analyse_batch(subs, workers=1)
    parallel = analyse_batch(subs, workers=2, parallel_from=1)
    assert [(p.a, p.b, p.comparison.score) for p in serial.pairs] == [
        (p.a, p.b, p.comparison.score) for p in parallel.pairs]


def test_percentile_places_a_score_within_its_class():
    result = analyse_batch(class_of_six())
    top = result.pairs[0].comparison.score
    assert result.percentile(top) >= 0.9
    assert result.percentile(0.0) == 0.0
