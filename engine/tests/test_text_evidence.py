"""Shared message text and comments: small, separate evidence that can only add."""

import pytest

from codedna import compare, normalise, prepare

BASE = "n = int(input())\nt = 0\nwhile n > 0:\n    t = t + n % 10\n    n = n // 10\nprint(t, t)\n"
OTHER = "n = int(input())\nt = 1\nfor i in range(n):\n    t = t * 2 - i\nprint(t, t)\n"


def pair(a, b, **kw):
    return compare(prepare(normalise(a, "python", **kw)), prepare(normalise(b, "python", **kw)))


def with_text(src, words, comment=""):
    return (f"# {comment}\n" if comment else "") + src.replace("print(t", f"print('{words}', t")


def test_same_messages_and_comments_raise_the_score():
    words, note = "the digital root of your number is", "walk over every digit from the right side"
    plain = pair(BASE, OTHER).score
    assert pair(with_text(BASE, words), with_text(OTHER, words)).score > plain
    both = pair(with_text(BASE, words, note), with_text(OTHER, words, note))
    assert both.score > pair(with_text(BASE, words), with_text(OTHER, words)).score
    assert both.text["messages"] > 0.5 and both.text["comments"] > 0.5


def test_different_text_never_lowers_the_score():
    plain = pair(BASE, BASE).score
    assert pair(with_text(BASE, "sum of digits"), with_text(BASE, "jumlah angka")).score == plain


def test_one_shared_word_hardly_matters():
    assert pair(with_text(BASE, "sum"), with_text(OTHER, "sum")).text["messages"] <= 0.25


def test_text_from_the_starter_file_is_not_evidence():
    starter = "# write your solution for exercise seven below this line\nprint('welcome to exercise seven')\n"
    result = pair(starter + BASE, starter + OTHER, templates=[starter])
    assert result.text == {"messages": 0.0, "comments": 0.0}


def test_text_alone_cannot_make_a_pair_look_like_a_copy():
    words = "the quick brown fox jumps over the lazy dog every single morning"
    result = pair(f"print('{words}')\n" + BASE, f"print('{words}')\nx = g(h(1), [2, 3])\n")
    assert result.score - result.structural <= 0.1


def test_structural_score_is_reported_separately():
    result = pair(BASE, OTHER)
    assert result.structural == pytest.approx(
        sum(result.weights[k] * result.signals[k] for k in result.weights))
    assert result.score >= result.structural
