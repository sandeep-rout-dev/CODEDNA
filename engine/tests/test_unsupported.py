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


def test_what_did_not_compile_is_wrong_and_long_is_explained():
    settings = {"kind": "program", "tests": [{"input": "", "expected": "6227020800"}],
                "tolerance": None, "numbersOnly": False, "seconds": 5}  # fmt: skip
    bad = {**case("not_compiled", detail="expected ';'"), "path": "main.c", "line": 4}
    far = {**bad, "path": "list.h"}
    runs = [{"name": "a", "main": "main.c", "cases": [bad]}, {"name": "b", "main": "main.c", "cases": [far]},
            {"name": "c", "main": "main.c", "cases": [case("ok", "1932053504", "uses long")]},
            {"name": "d", "main": "main.c", "cases": [case("ok", "6227020800", "uses long")]}]  # fmt: skip
    a, b, c, d = [s["cases"][0] for s in judge(settings, runs)["students"]]
    assert (a["passed"], a["message"]) == (False, "Did not compile: line 4: expected ';'")
    assert b["message"] == "Did not compile: line 4 of list.h: expected ';'"
    assert c["passed"] is False and "32 bits here, as on Windows" in c["message"]
    assert (d["passed"], d["message"]) == (True, "")
