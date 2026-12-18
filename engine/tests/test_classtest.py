"""Judging a class's answers and finding rare shared mistakes."""

import json
import re

import pytest

from codedna import web
from codedna.explain import BANNED

SETTINGS = {"kind": "program", "tolerance": None, "numbersOnly": False, "seconds": 5, "main": {}}


def case(output="", status="ok", detail="", path=None, line=None):
    return {"status": status, "output": output, "detail": detail, "path": path, "line": line}


def judge(answers, expected, **settings):
    """`answers` gives every student's outputs, or whole cases."""
    tests = [{"input": "", "expected": e} for e in expected]
    runs = [{"name": name, "main": "main.py",
             "cases": [case(a) if isinstance(a, str) else a for a in given]}
            for name, given in answers.items()]  # fmt: skip
    request = {"settings": {**SETTINGS, **settings, "tests": tests}, "runs": runs}
    return json.loads(web.judge_tests(json.dumps(request)))


def passed(out):
    return {s["name"]: s["passed"] for s in out["students"]}


def message(given, **settings):
    return judge({"a": [given]}, ["1"], **settings)["students"][0]["cases"][0]["message"]


def check(tests, **settings):
    tests = [{"input": i, "expected": e} for i, e in tests]
    return json.loads(web.check_tests(json.dumps({**SETTINGS, **settings, "tests": tests})))


# ---- right or wrong ----------------------------------------------------------------


def test_spaces_at_line_ends_and_empty_last_lines_never_matter():
    assert passed(judge({"a": ["1 2 \r\n3\n\n"], "b": ["12\n3"]}, ["1 2\n3"])) == {"a": 1, "b": 0}


def test_decimal_places_do_not_make_a_correct_answer_wrong():
    out = judge({"a": ["30.0"], "b": ["30"], "c": ["31"]}, ["30"], tolerance=0.01)
    assert passed(out) == {"a": 1, "b": 1, "c": 0}
    assert passed(judge({"a": ["30.0"]}, ["30"])) == {"a": 0}


def test_numbers_inside_text_and_lists_may_differ_a_little():
    out = judge({"a": ["[3.3333, 2.0], done"], "b": ["[3.3333, 3.0], done"]},
                ["[3.333, 2], done"], tolerance=0.01)  # fmt: skip
    assert passed(out) == {"a": 1, "b": 0}


def test_the_difference_allowed_does_not_grow_with_the_number():
    out = judge({"a": ["1005"], "b": ["1000.004"]}, ["1000"], tolerance=0.01)
    assert passed(out) == {"a": 0, "b": 1}
    big = judge({"a": ["2432902008176640001"]}, ["2432902008176640000"], tolerance=0.01)
    assert passed(big) == {"a": 0}
    odd = judge({"a": ["1e99999999999999999999"], "b": ["9" * 5000]}, ["1"], tolerance=0.01)
    assert passed(odd) == {"a": 0, "b": 0}


def test_numbers_only_ignores_the_words():
    out = judge({"a": ["Average: 30.00\nPassed: 2"], "b": ["30 2"], "c": ["Average is 30.\n3"]},
                ["30 2"], numbersOnly=True)  # fmt: skip
    assert passed(out) == {"a": 1, "b": 1, "c": 0}


def test_functions_are_judged_by_value():
    answers = {"a": ["20.0", "{'a': 1, 'b': 2}"], "b": ["'20'", "None"]}
    out = judge(answers, ["20", '{"b": 2, "a": 1}'], kind="function")
    assert passed(out) == {"a": 2, "b": 0}


def test_returning_nothing_is_right_when_nothing_is_expected():
    given = case("[1, 2]", detail="returned nothing")
    assert passed(judge({"a": [given]}, ["None"], kind="function")) == {"a": 1}
    assert passed(judge({"a": [given]}, ["[1, 2]"], kind="function")) == {"a": 1}


def test_a_program_that_failed_did_not_pass_even_with_the_right_output():
    assert passed(judge({"a": [case("1", "error", "ValueError")]}, ["1"])) == {"a": 0}


# ---- the answer most programs gave -------------------------------------------------


def test_without_answers_the_majority_decides_only_in_a_class_of_five():
    found = judge({n: ["6"] for n in "abcd"} | {"e": ["5"]}, [None])
    assert found["references"] == [{"text": "6", "from": "majority"}]
    assert passed(found)["e"] == 0
    small = judge({n: ["6"] for n in "abc"} | {"e": ["5"]}, [None])
    assert small["references"] == [None]
    assert {s["cases"][0]["passed"] for s in small["students"]} == {None}


def test_half_is_not_a_majority():
    answers = {n: ["6"] for n in "abc"} | {n: [case(status="timeout")] for n in "def"}
    assert judge(answers, [None])["references"] == [None]


def test_the_teachers_answer_wins_over_the_majority():
    out = judge({n: ["6"] for n in "abcde"}, ["7"])
    assert out["references"] == [{"text": "7", "from": "teacher"}]


def test_an_expected_answer_of_only_spaces_is_no_answer():
    assert judge({n: ["6"] for n in "abcde"}, [" \n"])["references"][0]["from"] == "majority"
    assert check([("1", " ")], numbersOnly=True) == check([("f(1)", " ")], kind="function") == []


def test_printing_nothing_or_instead_of_returning_is_never_the_majority():
    assert judge({n: ["\n"] for n in "abcde"}, [None])["references"] == [None]
    given = case("None", detail="printed instead of returned: 5")
    out = judge({n: [given] for n in "abcde"}, [None], kind="function")
    assert out["references"] == [None]


# ---- shared mistakes ---------------------------------------------------------------


def test_a_rare_shared_wrong_answer_is_listed_and_a_common_one_is_not():
    answers = {f"s{i}": ["6", "6"] for i in range(6)} | {"x": ["6", "-1"], "y": ["6", "-1"]}
    [found] = judge(answers, ["6", "6"])["shared"]
    assert (found["a"], found["b"], found["tests"]) == ("x", "y", [1])
    assert found["text"] == (
        "Both gave the same wrong answer on 1 of 2 tests. "
        'Test 2: "-1", which 2 of 8 programs gave. Wrong is judged against your answers. '
        "One misunderstanding can lead to the same mistake."
    )
    common = {f"s{i}": ["6"] for i in range(4)} | {f"w{i}": ["-1"] for i in range(4)}
    assert judge(common, ["6"])["shared"] == []


def test_the_most_surprising_pair_comes_first():
    answers = {f"s{i}": ["1", "1", "1"] for i in range(10)}
    answers |= {"p": ["9", "1", "1"], "q": ["9", "1", "1"], "r": ["9", "1", "1"]}
    answers |= {"x": ["1", "8", "7"], "y": ["1", "8", "7"]}
    shared = judge(answers, ["1", "1", "1"])["shared"]
    assert [(s["a"], s["b"]) for s in shared] == [("x", "y"), ("p", "q"), ("p", "r"), ("q", "r")]
    assert shared[0]["tests"] == [1, 2]


def test_the_rarest_answer_is_the_one_quoted():
    answers = {f"s{i}": ["1", "1"] for i in range(8)} | {f"c{i}": ["9", "1"] for i in range(3)}
    answers |= {"x": ["9", "8"], "y": ["9", "8"]}
    [found] = judge(answers, ["1", "1"])["shared"]
    assert found["tests"] == [0, 1] and "Test 2:" in found["text"]


def test_with_a_majority_the_reason_says_what_wrong_means():
    answers = {f"s{i}": ["6"] for i in range(6)} | {"x": ["-1"], "y": ["-1"]}
    [found] = judge(answers, [None])["shared"]
    assert "Wrong is judged against the answer most programs gave." in found["text"]


@pytest.mark.parametrize("given", [
    "6",
    "",
    " \n",
    case("5", "timeout"),
    case("5", "output_limit"),
    case("5", "memory"),
    case("5", "not_tried"),
    case("5", "missing_module", "numpy"),
    case("None", detail="printed instead of returned: 5"),
])  # fmt: skip
def test_what_never_counts_as_a_shared_mistake(given):
    answers = {f"s{i}": ["6"] for i in range(8)} | {"x": [given], "y": [given]}
    assert judge(answers, ["6"])["shared"] == []


def test_the_same_output_before_the_same_kind_of_stop_counts():
    given = case("5\n", "error", "IndexError: x")
    answers = {f"s{i}": ["6"] for i in range(8)} | {"x": [given], "y": [given], "z": ["5"]}
    assert len(judge(answers, ["6"])["shared"]) == 1


def test_long_answers_are_cut():
    answers = {f"s{i}": ["6"] for i in range(8)} | {"x": ["ab\n" * 40], "y": ["ab\n" * 40]}
    [found] = judge(answers, ["6"])["shared"]
    quoted = re.search('"(.*)"', found["text"])[1]
    assert quoted == ("ab " * 40)[:40].strip() + "…"


# ---- wording -----------------------------------------------------------------------


@pytest.mark.parametrize("given, says", [
    (case("1"), ""),
    (case(status="timeout"), "Stopped after 5 seconds"),
    (case(status="output_limit"), "Printed too much"),
    (case(status="memory"), "Used too much memory"),
    (case(status="not_tried"), "Not tried"),
    (case(status="more_input", line=2, path="main.py"), "Asked for more input than the test has"),
    (case(status="missing_module", detail="numpy"), "Needs numpy, which isn't available here"),
    (case(status="missing_function", detail="average"), "No function named average"),
    (case(status="error", detail="IndexError: list index out of range", path="main.py", line=4),
     "IndexError: list index out of range (line 4)"),
    (case(status="error", detail="NameError: x", path="lib/helper.py", line=2),
     "NameError: x (line 2 of lib/helper.py)"),
    (case(status="error", detail="Python stopped working"), "Python stopped working"),
    (case("None", detail="printed instead of returned: 5.33"),
     "Printed the answer instead of returning it: 5.33"),
    (case("[1]", detail="returned nothing"), ""),
])  # fmt: skip
def test_messages(given, says):
    assert message(given) == says
    assert not [w for w in BANNED if w in says.lower()]


def test_one_second_is_not_seconds():
    assert message(case(status="timeout"), seconds=1) == "Stopped after 1 second"


# ---- checking tests ----------------------------------------------------------------

CALL = "Write a call with plain values, such as average([10, 20, 30])"


@pytest.mark.parametrize("text", [
    "average", "average(x)", "average([1]", "", "a.b(1)", "f(*[1])", "f(**{})", "f(g(1))",
    "1", "f(1); g(2)", "f(\0)", "f(" + "[" * 5000,
])  # fmt: skip
def test_what_is_not_a_call_with_plain_values(text):
    assert check([("f(1)", None), (text, None)], kind="function") == [{"test": 1, "message": CALL}]


def test_good_tests_have_no_problems():
    calls = [("average([10, -20.5])", "20"), (" f('a', b=(1, 2)) ", "{'a': [None, True]}")]
    assert check(calls, kind="function") == []
    assert check([("", None), ("anything", "YES")]) == []


def test_expected_values():
    [found] = check([("f(1)", "x +")], kind="function")
    assert found["message"] == "Write a plain value, such as 20, 'yes' or [1, 2]"
    [found] = check([("1", "YES")], numbersOnly=True)
    assert found["message"] == "Comparing numbers only needs a number in the expected answer"


def test_making_inputs():
    asked = {"spec": "n: int 1..10\nmarks: int[n] 0..100", "count": 4}
    made = json.loads(web.make_inputs(json.dumps(asked)))["inputs"]
    assert len(made) == 4 and made[0] == "1\n0\n"
    asked["spec"] = "n: int 5..1"
    assert json.loads(web.make_inputs(json.dumps(asked))) == {"problem": "Line 1: 5..1 is empty"}
    asked["spec"] = "n: int 1..100000\nmarks: int[n] 0..100"
    assert "too long" in json.loads(web.make_inputs(json.dumps(asked)))["problem"]


def test_different_crashes_after_the_same_output_are_not_the_same_mistake():
    first = case("Results:\n", "error", "IndexError: list index out of range")
    second = case("Results:\n", "error", "ValueError: bad value")
    answers = {f"s{i}": ["42"] for i in range(8)} | {"a": [first], "b": [second]}
    assert judge(answers, ["42"])["shared"] == []


def test_numbers_only_ignores_trailing_zeros_even_without_decimal_differences():
    out = judge({"a": ["Average: 2.50"], "b": ["2.5000"], "c": ["2.05"]}, ["2.5"], numbersOnly=True)
    assert passed(out) == {"a": 1, "b": 1, "c": 0}


def test_a_quoted_answer_holds_no_invisible_characters():
    odd = "\u202e1-\u200b"
    answers = {f"s{i}": ["6"] for i in range(8)} | {"x": [odd], "y": [odd]}
    [found] = judge(answers, ["6"])["shared"]
    assert '"1-"' in found["text"]
    assert not re.search(r"[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]", found["text"])
