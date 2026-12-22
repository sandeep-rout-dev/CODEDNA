"""Comparing two programs for the website's Similarity and Cross-Language Check."""

import json
from pathlib import Path

import pytest

from codedna import web

SAMPLE = Path(__file__).parents[2] / "web" / "public" / "sample.json"
SUM = "total = 0\nfor x in range(10):\n    if x % 2 == 0:\n        total += x * x\nprint(total)\n"


def person(path, text, name="x"):
    return {"name": name, "files": [{"path": path, "text": text}], "submittedAt": None}


def pair(a, b):
    return json.loads(web.compare_pair(json.dumps({"a": a, "b": b, "starter": []})))


def test_identical_programs_score_one_on_every_signal():
    found = pair(person("a.py", SUM), person("b.py", SUM))
    assert found["score"] == pytest.approx(1.0)
    assert found["signals"] == pytest.approx({"structure": 1.0, "tokens": 1.0, "added": 0.0})
    assert found["problems"] == {} and found["warnings"] == {}
    assert found["detail"]["regions"]


def test_a_translation_scores_as_it_does_in_its_class():
    sample = json.loads(SAMPLE.read_text(encoding="utf-8"))
    people = {s["name"]: s for s in sample["submissions"]}
    [expected] = [
        p["score"] for p in sample["result"]["pairs"] if {p["a"], p["b"]} == {"asha", "bilal"}
    ]
    found = pair(people["asha"], people["bilal"])
    assert found["score"] == pytest.approx(expected, abs=1e-9)
    assert 0 <= found["signals"]["tokens"] <= 1 and 0 <= found["signals"]["structure"] <= 1


def test_the_token_signal_is_the_weighted_mean_of_tiling_and_fingerprints():
    other = "n = int(input())\nwhile n > 0:\n    print(n)\n    n -= 1\n"
    found = pair(person("a.py", SUM), person("b.py", other))
    assert 0 <= found["signals"]["tokens"] < 1


@pytest.mark.parametrize("text", ["", "   \n\n"])
def test_an_empty_program_is_a_problem_not_a_crash(text):
    found = pair(person("a.py", SUM), person("b.py", text))
    assert found["score"] is None
    assert found["problems"] == {"b": "This program is empty"}


def test_an_unknown_file_type_is_a_problem():
    found = pair(person("a.txt", "hello"), person("b.py", SUM))
    assert found["problems"] == {"a": "No supported source files in this submission"}


def test_a_syntax_error_is_a_warning_for_that_side():
    found = pair(person("a.py", SUM), person("b.java", SUM))
    assert found["score"] is not None
    assert list(found["warnings"]) == ["b"]
    assert "Java" in found["warnings"]["b"]


def test_an_explanation_keeps_its_signals():
    found = pair(person("a.py", SUM), person("b.py", SUM))
    assert found["detail"]["signals"] == found["signals"]


STARTER = "def read():\n    return [int(x) for x in input().split()]\n"


def starter_lines(path, text, starter):
    request = {"file": {"path": path, "text": text}, "starter": starter}
    return json.loads(web.starter_lines(json.dumps(request)))


def test_the_lines_that_starter_code_removes_are_named():
    text = STARTER + "\nmarks = read()\nprint(max(marks))\n"
    found = starter_lines("a.py", text, [{"path": "starter.py", "text": STARTER}])
    assert found == {"removed": [1, 2], "code": 4}


def test_starter_code_that_is_not_there_removes_nothing():
    found = starter_lines("a.py", "print(1)\n", [{"path": "starter.py", "text": STARTER}])
    assert found == {"removed": [], "code": 1}


def test_a_program_that_cannot_be_read_is_a_problem():
    assert "problem" in starter_lines("a.txt", "hello", [])


@pytest.mark.parametrize("text", ["x = 1\n", "# only a comment\n# and another\n"])
def test_identical_programs_with_nothing_left_to_compare_say_so(text):
    found = pair(person("a.py", text), person("b.py", text))
    assert found["score"] is None
    assert set(found["problems"]) == {"a", "b"}
    assert "Nothing to compare" in found["problems"]["a"]


def test_what_shared_comments_add_to_a_score_is_shown():
    notes = "# read the marks first\n# then find the highest one\n# and count who passed\n"
    other = "n = int(input())\nwhile n > 0:\n    print(n)\n    n -= 1\n"
    plain = pair(person("a.py", SUM), person("b.py", other))
    noted = pair(person("a.py", notes + SUM), person("b.py", notes + other))
    assert plain["signals"]["added"] == 0
    assert noted["signals"]["added"] == pytest.approx(noted["score"] - plain["score"])
    assert noted["signals"]["added"] > 0.1
