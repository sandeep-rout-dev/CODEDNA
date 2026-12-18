"""The driver that runs one student's program. Each test starts it the way the plan says."""

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

DRIVER = Path(__file__).parents[1] / "codedna" / "sandbox.py"


def reports(files, tests, kind="program", main="main.py", limit=64_000):
    request = {
        "files": [{"path": p, "text": t} for p, t in files.items()],
        "main": main, "kind": kind, "tests": tests, "outputLimit": limit,
    }  # fmt: skip
    done = subprocess.run(
        [sys.executable, "-I", str(DRIVER)],
        check=False, input=json.dumps(request).encode(), capture_output=True, timeout=30,
    )  # fmt: skip
    assert done.returncode == 0, done.stderr.decode()
    return [json.loads(line) for line in done.stdout.decode().splitlines()]


def go(files, tests, kind="program", main="main.py", limit=64_000):
    return [r for r in reports(files, tests, kind, main, limit) if "case" in r]


def call(code, test, **more):
    [case] = go({"main.py": code}, [test], kind="function", **more)
    return case


def test_each_test_is_announced_before_it_runs():
    assert reports({"main.py": "print(input())"}, ["a\n", "b\n"]) == [
        {"start": 0},
        {"case": 0, "status": "ok", "output": "a\n", "detail": "", "path": None, "line": None},
        {"start": 1},
        {"case": 1, "status": "ok", "output": "b\n", "detail": "", "path": None, "line": None},
    ]


def test_prompts_are_not_output():
    [case] = go({"main.py": 'n = int(input("Enter n: "))\nprint(n * 2)'}, ["5\n"])
    assert (case["status"], case["output"]) == ("ok", "10\n")


@pytest.mark.parametrize("code", [
    "import sys\nprint(sum(map(int, sys.stdin.read().split())))",
    "print(sum(map(int, open(0).read().split())))",
    "with open('/dev/stdin') as f: print(sum(map(int, f)))",
    "import sys\nprint(sum(int(x) for x in sys.stdin.buffer.read().split()))",
    "import sys\ninput = sys.stdin.readline\nprint(int(input()) + int(input()))",
    "print(int(input()) + int(input()))\nexit()",
    "import os\nprint(int(input()) + int(input()))\nos._exit(0)",
    "import sys\nsys.stdout.write(str(int(input()) + int(input())) + '\\n')\nsys.exit(0)",
    "import sys\nsys.stdout.buffer.write(b'%d\\n' % (int(input()) + int(input())))",
    "def main(): print(int(input()) + int(input()))\nif __name__ == '__main__': main()",
])  # fmt: skip
def test_every_usual_way_to_read_and_print(code):
    assert go({"main.py": code}, ["2\n3\n"])[0]["output"] == "5\n"


def test_the_last_line_of_input_needs_no_newline():
    assert go({"main.py": "print(input() + input())"}, ["a\r\nb"])[0]["output"] == "ab\n"


def test_nothing_is_left_over_between_tests():
    code = "import helper\nhelper.seen.append(1)\nprint(len(helper.seen))"
    cases = go({"main.py": code, "helper.py": "seen = []"}, ["", ""])
    assert [c["output"] for c in cases] == ["1\n", "1\n"]
    code = "open('log.txt', 'a').write('x')\nprint(open('log.txt').read())"
    assert [c["output"] for c in go({"main.py": code}, ["", ""])] == ["x\n", "x\n"]


def test_replacing_print_or_input_lasts_for_one_test():
    code = "import builtins, sys\nprint(input())\nbuiltins.input = builtins.open = None\nsys.stdout = None"
    assert [c["output"] for c in go({"main.py": code}, ["a", "b"])] == ["a\n", "b\n"]


def test_a_student_file_named_like_a_standard_module_does_not_break_the_driver():
    files = {
        "main.py": "print(1)",
        "random.py": "x",
        "json.py": "x",
        "os.py": "x",
        "shutil.py": "x",
    }
    assert [c["output"] for c in go(files, ["", ""])] == ["1\n", "1\n"]


def test_a_helper_named_like_a_standard_module_is_the_students_own():
    files = {"main.py": "from queue import Mine\nprint(Mine.x)", "queue.py": "class Mine: x = 7"}
    assert [c["output"] for c in go(files, ["", ""])] == ["7\n", "7\n"]


def test_the_same_random_numbers_every_time():
    code = "import random\nprint(random.randint(1, 10**9))"
    first, second = go({"main.py": code}, ["", ""])
    assert first["output"] == second["output"] == go({"main.py": code}, [""])[0]["output"]


def test_a_program_in_a_folder_finds_the_files_beside_it():
    files = {"work/main.py": "import helper\nfrom parts import one\nprint(helper.x + one.y)",
             "work/helper.py": "x = 1", "work/parts/one.py": "y = 2"}  # fmt: skip
    assert go(files, [""], main="work/main.py")[0]["output"] == "3\n"


def test_files_outside_the_folder_are_not_written(tmp_path):
    outside = tmp_path / "outside.py"
    go({"main.py": "", str(outside): "x", "../../outside.py": "x"}, [""])
    assert not outside.exists()


def test_errors_name_the_students_own_line():
    files = {
        "main.py": "import helper\nhelper.first([])",
        "helper.py": "def first(x):\n    return x[0]",
    }
    [case] = go(files, [""])
    assert case["status"] == "error" and case["detail"] == "IndexError: list index out of range"
    assert (case["path"], case["line"]) == ("helper.py", 2)


def test_an_error_inside_the_library_names_the_line_that_called_it():
    [case] = go({"main.py": "import json\n\njson.loads('x')"}, [""])
    assert case["detail"].startswith("JSONDecodeError: ") and case["line"] == 3


def test_output_before_an_error_is_kept():
    [case] = go({"main.py": "print(1)\nassert False"}, [""])
    assert (case["output"], case["detail"]) == ("1\n", "AssertionError")


def test_syntax_errors_have_their_line():
    [case] = go({"main.py": "x = 1\nprint(x"}, [""])
    assert case["status"] == "error" and case["line"] == 2
    assert case["detail"] == "SyntaxError: '(' was never closed"


def test_a_byte_order_mark_is_not_an_error():
    assert (
        go({"main.py": "\ufeff# -*- coding: latin-1 -*-\nprint('é')"}, [""])[0]["output"] == "é\n"
    )


def test_asking_for_more_input():
    [case] = go({"main.py": "a = input()\nb = input()"}, ["1\n"])
    assert (case["status"], case["line"]) == ("more_input", 2)


def test_a_missing_module_is_named():
    [case] = go({"main.py": "import numpy.linalg as la"}, [""])
    assert (case["status"], case["detail"]) == ("missing_module", "numpy")


def test_output_at_the_limit_is_fine_and_past_it_stops_the_program():
    code = "n = int(input())\nprint('x' * n, end='')\n"
    inside, over = go({"main.py": code}, ["10", "11", "1"], limit=10)
    assert (inside["status"], inside["output"]) == ("ok", "x" * 10)
    assert (over["status"], over["output"]) == ("output_limit", "x" * 10)


def test_catching_everything_does_not_hide_the_output_limit():
    code = "for i in range(100):\n    try:\n        print('xxxx')\n    except BaseException:\n        pass"
    [case] = go({"main.py": code}, [""], limit=10)
    assert (case["status"], case["output"]) == ("output_limit", "xxxx\nxxxx\n")


def test_running_out_of_memory():
    [case] = go({"main.py": "raise MemoryError"}, ["", ""])
    assert case["status"] == "memory"


def test_endless_recursion_is_an_error():
    [case] = go({"main.py": "def f(): return f()\nf()"}, [""])
    assert case["detail"].startswith("RecursionError: ")


def test_an_error_that_cannot_be_described():
    code = "class Bad(Exception):\n    def __str__(self): raise ValueError\nraise Bad"
    assert go({"main.py": code}, [""])[0]["detail"] == "Bad"


# ---- functions -------------------------------------------------------------------


AVERAGE = "def average(marks):\n    return sum(marks) / len(marks)\n"


def test_a_function_gives_its_result():
    case = call(AVERAGE, "average([10, 20, 30])")
    assert (case["status"], case["output"]) == ("ok", "20.0")


def test_printing_outside_the_function_is_ignored():
    case = call(AVERAGE + "print('hello')", "average([1])")
    assert case["output"] == "1.0"


def test_an_error_outside_the_function_does_not_matter_once_it_is_defined():
    assert call(AVERAGE + "n = int(input('n: '))", "average([1])")["output"] == "1.0"
    case = call("n = 1 / 0\n" + AVERAGE, "average([1])")
    assert (case["status"], case["detail"], case["line"]) == (
        "error", "ZeroDivisionError: division by zero", 1)  # fmt: skip


def test_code_for_running_the_file_is_not_run():
    assert (
        call(AVERAGE + "if __name__ == '__main__':\n    while True: pass", "average([1])")["output"]
        == "1.0"
    )


def test_a_missing_function_is_named():
    case = call("x = 1", "average([1])")
    assert (case["status"], case["detail"]) == ("missing_function", "average")
    assert call("average = 3", "average([1])")["status"] == "missing_function"


@pytest.mark.parametrize("code, shown", [
    ("(1, 2)", "[1, 2]"),
    ("True", "True"),
    ("'abc'", "'abc'"),
    ("{'b': 1, 'a': (2,)}", "{'a': [2], 'b': 1}"),
    ("{'b', 'a', 'c'}", "{'a', 'b', 'c'}"),
    ("set()", "set()"),
    ("None", "None"),
    ("range(3)", "range(0, 3)"),
])  # fmt: skip
def test_how_results_are_written(code, shown):
    assert call(f"def f(): return {code}", "f()")["output"] == shown


def test_returning_nothing_gives_the_list_after_the_call():
    case = call("def tidy(x): x.sort()", "tidy([3, 1, 2])")
    assert (case["output"], case["detail"]) == ("[1, 2, 3]", "returned nothing")
    case = call("def tidy(x):\n    print('sorting')\n    x.sort()", "tidy([3, 1, 2])")
    assert case["output"] == "[1, 2, 3]"


@pytest.mark.parametrize("test", ["average([5.33])", "average(5.33)"])
def test_printing_instead_of_returning_is_said(test):
    case = call("def average(x): print(5.33)", test)
    assert (case["status"], case["output"]) == ("ok", "None")
    assert case["detail"] == "printed instead of returned: 5.33"


def test_an_error_in_the_function():
    case = call(AVERAGE, "average([])")
    assert (case["detail"], case["line"]) == ("ZeroDivisionError: division by zero", 2)
    assert call("def f(): exit()", "f()")["detail"] == "SystemExit"
    assert call("def f(): return input()", "f()")["status"] == "more_input"


def test_named_arguments_and_a_fresh_file_for_every_test():
    code = "seen = []\ndef add(a, b=0):\n    seen.append(1)\n    return a + b + len(seen)"
    cases = go({"main.py": code}, ["add(1, b=2)", "add(1)"], kind="function")
    assert [c["output"] for c in cases] == ["4", "2"]


def test_a_huge_result_is_cut():
    case = call("def f(): return 'x' * 100", "f()", limit=10)
    assert (case["status"], len(case["output"])) == ("output_limit", 10)


def test_the_results_the_browser_is_compared_with_are_up_to_date():
    folder = Path(__file__).parents[2] / "web" / "tests" / "tester"
    # tests/programs.py has the same name, so load this one under a name of its own
    spec = importlib.util.spec_from_file_location("browser_programs", folder / "programs.py")
    programs = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(programs)

    saved = json.loads((folder / "programs.json").read_text(encoding="utf-8"))
    assert programs.results() == saved, "run python web/tests/tester/programs.py"
