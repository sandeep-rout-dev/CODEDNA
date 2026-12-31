"""A program that needs something the website doesn't have is neither right nor wrong."""

from codedna.classtest import judge


def case(status, output="", detail=""):
    return {"status": status, "output": output, "detail": detail, "path": None, "line": None}


def test_unsupported_is_no_mistake_and_no_shared_one():
    runs = [{"name": n, "main": "main.js", "cases": [case("ok", "4\n")]} for n in "abcdefgh"]
    runs += [
        {"name": n, "main": "main.js", "cases": [case("unsupported", "5\n", "express")]} for n in "xy"
    ]
    settings = {"kind": "program", "tests": [{"input": "", "expected": "4"}],
                "tolerance": None, "numbersOnly": False, "seconds": 5}  # fmt: skip
    judged = judge(settings, runs)
    last = judged["students"][-1]
    assert last["cases"][0]["passed"] is None
    assert last["cases"][0]["message"] == "Can't be run here: it uses express"
    assert last["passed"] == 0
    assert judged["shared"] == []


def test_the_same_wrong_answer_in_two_languages_is_shared():
    runs = [{"name": n, "main": "main.py", "cases": [case("ok", "4\n")]} for n in "abcdefg"]
    runs += [{"name": "py", "main": "main.py", "cases": [case("ok", "5.0\n")]},
             {"name": "js", "main": "main.js", "cases": [case("ok", "5\n")]}]  # fmt: skip
    settings = {"kind": "program", "tests": [{"input": "", "expected": "4"}],
                "tolerance": 0.01, "numbersOnly": False, "seconds": 5}  # fmt: skip
    assert [(p["a"], p["b"]) for p in judge(settings, runs)["shared"]] == [("py", "js")]
