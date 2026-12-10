"""Decimal tolerance and "write this function" assignments for the Code Tester."""

import pytest

from codedna.behaviour import (
    FunctionCase,
    TestCase,
    outputs_match,
    run_function_tests,
    run_tests,
)
from codedna.runner import Limits, SubprocessRunner, toolchain_missing

RUNNER = SubprocessRunner(trusted=True, limits=Limits(seconds=3))


def test_decimals_match_within_tolerance():
    assert outputs_match("0.30000000000000004", "0.3", tolerance=1e-6)
    assert outputs_match("1.0 2.5\n7", "1 2.5000001\n7", tolerance=1e-6)
    assert not outputs_match("0.31", "0.3", tolerance=1e-6)
    assert not outputs_match("0.30000000000000004", "0.3", tolerance=None)
    assert not outputs_match("1 2", "1 2 3", tolerance=1e-6)
    assert not outputs_match("abc", "abd", tolerance=1e-6)


def test_teacher_tests_can_use_a_tolerance():
    src = "print(0.1 + 0.2)\n"
    assert run_tests(src, "python", [TestCase("", "0.3")], RUNNER).passed == 0
    assert run_tests(src, "python", [TestCase("", "0.3")], RUNNER, tolerance=1e-9).passed == 1


ADD = "def add(a, b):\n    print('debugging', a)\n    return a + b\n"
CASES = [FunctionCase([1, 2], 3), FunctionCase([10, -4], 6), FunctionCase([[1], [2]], [1, 2])]


def test_python_function_task_ignores_printed_debug_output():
    report = run_function_tests(ADD, "python", "add", CASES, RUNNER)
    assert [c.passed for c in report.cases] == [True, True, True]


def test_wrong_function_fails_its_cases():
    wrong = "def add(a, b):\n    return a - b\n"
    assert run_function_tests(wrong, "python", "add", CASES[:2], RUNNER).passed == 0


def test_missing_function_is_a_runtime_error_not_a_crash():
    report = run_function_tests("x = 1\n", "python", "add", CASES[:1], RUNNER)
    assert report.cases[0].status == "runtime_error" and report.passed == 0


def test_javascript_function_task():
    if toolchain_missing("javascript"):
        pytest.skip("node not installed")
    src = "function add(a, b) { console.log('hi'); return a + b; }\n"
    assert run_function_tests(src, "javascript", "add", CASES[:2], RUNNER).passed == 2


def test_function_returning_a_float_uses_the_tolerance():
    src = "def avg(xs):\n    return sum(xs) / len(xs)\n"
    cases = [FunctionCase([[0.1, 0.2]], 0.15)]
    assert run_function_tests(src, "python", "avg", cases, RUNNER, tolerance=1e-9).passed == 1


def test_function_tasks_in_other_languages_are_refused_clearly():
    with pytest.raises(ValueError, match="Python and JavaScript"):
        run_function_tests("int add(int a, int b) { return a + b; }", "c", "add", CASES, RUNNER)


def test_function_names_are_checked():
    with pytest.raises(ValueError, match="name"):
        run_function_tests(ADD, "python", "add(); import os", CASES, RUNNER)
