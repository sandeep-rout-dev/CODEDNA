"""Plain-language explanations built only from measured evidence."""

import re

import pytest
from fixtures import DISGUISED, INDEPENDENT, ORIGINAL, SECOND, UNRELATED, at
from samples import SAMPLES

from codedna import compare, normalise, prepare
from codedna.direction import Profile, estimate_direction
from codedna.explain import BANNED, explain


def profile(name, src, lang="python", when=None):
    return Profile(name, lang, when, prepare(normalise(src, lang)))


def run(a, b):
    comparison = compare(a.prepared, b.prepared)
    return explain(a, b, comparison, estimate_direction(a, b, comparison))


def codes(explanation):
    return {r.code for r in explanation.reasons}


def test_disguised_copy_lists_each_disguise():
    found = run(profile("ana", ORIGINAL), profile("ben", DISGUISED))
    assert {"reordered", "names_differ", "loop_form", "no_effect_code"} <= codes(found)
    dead = next(r for r in found.reasons if r.code == "no_effect_code")
    assert dead.b_lines == [(3, 3), (13, 14)] and "ben" in dead.text


def test_cross_language_pair_says_so():
    gcd = SAMPLES["gcd"]
    found = run(profile("x", gcd["c"], "c"), profile("y", gcd["python"]))
    reason = next(r for r in found.reasons if r.code == "cross_language")
    assert "C" in reason.text and "Python" in reason.text


def test_same_names_are_mentioned():
    assert "names_shared" in codes(run(profile("a", ORIGINAL), profile("b", ORIGINAL)))


def test_short_programs_carry_a_caution():
    short = "def f(a):\n    return a * 2 + 1\n"
    assert "short" in codes(run(profile("a", short), profile("b", short)))


def test_unrelated_pair_has_a_low_similarity_summary():
    found = run(profile("a", ORIGINAL), profile("b", UNRELATED))
    assert "little" in found.summary.lower()


def test_timeline_is_stated_without_guessing_who_came_first():
    """Benchmark finding: the estimate was no better than reading the timestamps."""
    found = run(profile("a", ORIGINAL, when=at(0)), profile("b", DISGUISED, when=at(3)))
    reason = next(r for r in found.reasons if r.code == "timeline")
    assert "submitted 3.0 hours before" in reason.text and "does not show" in reason.text
    assert "confidence" not in reason.text and "%" not in reason.text


def test_summary_leaves_the_judgement_to_a_person():
    assert "review" in run(profile("a", ORIGINAL), profile("b", DISGUISED)).summary.lower()


ALL = [ORIGINAL, DISGUISED, INDEPENDENT, SECOND, UNRELATED]


@pytest.mark.parametrize("left", range(len(ALL)))
@pytest.mark.parametrize("right", range(len(ALL)))
def test_wording_never_states_a_verdict(left, right):
    found = run(profile("a", ALL[left], when=at(left)), profile("b", ALL[right], when=at(9)))
    text = " ".join([found.summary] + [r.text for r in found.reasons])
    assert not re.search("|".join(BANNED), text, re.IGNORECASE)


def test_zero_shared_names_reads_naturally():
    text = next(r.text for r in run(profile("a", ORIGINAL), profile("b", DISGUISED)).reasons
                if r.code == "names_differ")
    assert text.startswith("No identifier names appear in both")


def behaviour_evidence(**kw):
    from codedna.behaviour import BehaviourEvidence

    base = {"tests": 5, "identical": 5, "both_correct": 2, "shared_mistakes": [1, 3, 4],
            "rarity": 0.1, "strength": 9.9, "reference": "teacher answers"}
    return BehaviourEvidence(**(base | kw))


def explained_with(evidence):
    a, b = profile("a", ORIGINAL), profile("b", DISGUISED)
    comparison = compare(a.prepared, b.prepared)
    return explain(a, b, comparison, behaviour=evidence)


def test_shared_wrong_answers_are_explained_with_their_rarity():
    reason = next(r for r in explained_with(behaviour_evidence()).reasons
                  if r.code == "shared_mistakes")
    assert "3 of 5 tests" in reason.text and "2, 4, 5" in reason.text and "10%" in reason.text
    assert "teacher" in reason.text


def test_matching_correct_answers_carry_a_caution():
    found = explained_with(behaviour_evidence(shared_mistakes=[], rarity=0, strength=0,
                                              both_correct=5))  # fmt: skip
    reason = next(r for r in found.reasons if r.code == "same_behaviour")
    assert "5 of 5" in reason.text and "any working solution" in reason.text
    assert "shared_mistakes" not in codes(found)


def test_class_context_is_explained_when_known():
    a, b = profile("a", ORIGINAL), profile("b", DISGUISED)
    found = explain(a, b, compare(a.prepared, b.prepared), percentile=0.97)
    reason = next(r for r in found.reasons if r.code == "class_context")
    assert "97%" in reason.text and "this class" in reason.text


def test_pairs_that_are_normal_for_the_class_say_so():
    a, b = profile("a", ORIGINAL), profile("b", DISGUISED)
    comparison = compare(a.prepared, b.prepared)
    assert "usual_for_class" in codes(explain(a, b, comparison, standout=0.05))
    found = explain(a, b, comparison, standout=0.42)
    assert "stands_out" in codes(found) and any("0.42" in r.text for r in found.reasons)


def test_one_region_covers_and_two_regions_cover():
    found = run(profile("a", ORIGINAL), profile("b", ORIGINAL))
    text = next(r for r in found.reasons if r.code == "regions").text
    assert text.startswith("1 matching region covers 100% of a")


def test_lines_in_a_project_are_given_per_file():
    from codedna import normalise_many

    files = {"main.py": "def f(a):\n    unused = 3\n    return a + 1\n\nprint(f(2))\n",
             "util.py": "def g(b):\n    b = b * 2\n    spare = 1\n    other = 2\n    return b\n"}  # fmt: skip
    project = Profile("a", "python", None, prepare(normalise_many(files)))
    reason = next(r for r in run(project, project).reasons if r.code == "no_effect_code")
    assert "(main.py line 2; util.py lines 3-4)" in reason.text or \
           "(main.py line 2; util.py lines 3, 4)" in reason.text  # fmt: skip
    single = profile("a", files["main.py"])
    reason = next(r for r in run(single, single).reasons if r.code == "no_effect_code")
    assert "(line 2)" in reason.text
