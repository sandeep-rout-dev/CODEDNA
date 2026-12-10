"""Estimating which version came first. Always an estimate, never a fact."""

import pytest
from fixtures import DISGUISED, ORIGINAL, at

from codedna import compare, normalise, prepare
from codedna.direction import CAP, Profile, estimate_direction


def profile(name, src, when=None, lang="python"):
    return Profile(name, lang, when, prepare(normalise(src, lang)))


def estimate(a, b):
    return estimate_direction(a, b, compare(a.prepared, b.prepared))


def test_timestamps_alone_give_a_modest_estimate():
    a, b = profile("a", ORIGINAL, at(0)), profile("b", ORIGINAL, at(5))
    result = estimate(a, b)
    assert result.source == "a" and 0.6 < result.confidence < 0.85


def test_disguise_leftovers_point_to_the_other_file():
    result = estimate(profile("a", ORIGINAL), profile("b", DISGUISED))
    assert result.source == "a"
    assert any(e.name == "no_effect_code" and e.favours == "a" for e in result.evidence)


def test_structural_evidence_can_outweigh_an_earlier_timestamp():
    result = estimate(profile("orig", ORIGINAL, at(5)), profile("copy", DISGUISED, at(0)))
    assert result.source == "orig"


def test_no_evidence_means_undetermined():
    result = estimate(profile("a", ORIGINAL), profile("b", ORIGINAL))
    assert result.source is None and result.confidence == pytest.approx(0.5)


def test_argument_order_does_not_change_the_estimate():
    a, b = profile("a", ORIGINAL, at(1)), profile("b", DISGUISED, at(0))
    one, two = estimate(a, b), estimate(b, a)
    assert one.source == two.source and one.confidence == pytest.approx(two.confidence)


def test_confidence_never_reaches_certainty():
    a = profile("a", ORIGINAL, at(0))
    b = profile("b", DISGUISED + "\nunused2 = 1\nif 0:\n    g()\nwhile False:\n    g()\n", at(48))
    assert estimate(a, b).confidence <= CAP < 1


def test_unmatched_extra_code_is_not_used_as_evidence():
    """Benchmark finding: copies had more unmatched code in only 39% of 355 IR-Plag pairs."""
    padded = ORIGINAL + "\ndef helper(x):\n    return x * 3 + len(str(x))\n"
    result = estimate(profile("a", ORIGINAL), profile("b", padded))
    assert all(e.name != "extra_material" for e in result.evidence)
