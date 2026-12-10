"""Behaviour: teacher test runs, shared mistakes, and how rare they are in the class."""

import pytest
from programs import EXPECTED, FOREVER, INPUTS, PLUS_ONE, SKIPS_LAST, SUM

from codedna.behaviour import TestCase, compare_behaviour, normalise_output, run_class, run_tests
from codedna.runner import Limits, RunResult, SubprocessRunner, toolchain_missing

CASES = [TestCase(i, e) for i, e in zip(INPUTS, EXPECTED)]


class ScriptedRunner:
    """Answers from a table instead of running anything: fast, deterministic tests."""

    def __init__(self, table):
        self.table = table  # source -> list of outputs (or RunResult)

    def run_many(self, source, language, inputs):
        out = []
        for value in self.table[source][: len(inputs)]:
            out.append(value if isinstance(value, RunResult) else RunResult("ok", value, "", 0, 0.0))
        return out


def test_output_comparison_ignores_trailing_space_and_blank_lines():
    assert normalise_output("6 \r\n\n") == normalise_output("6")
    assert normalise_output("1  2\n") == normalise_output("1 2")
    assert normalise_output("12") != normalise_output("1 2")


def test_teacher_tests_report_pass_and_fail_per_case():
    runner = ScriptedRunner({"good": ["6", "5", "4"], "bad": ["6", "6", "4"]})
    assert run_tests("good", "python", CASES, runner).passed == 3
    report = run_tests("bad", "python", CASES, runner)
    assert report.passed == 2 and [c.passed for c in report.cases] == [True, False, True]


def test_timeout_counts_as_a_failure_with_its_reason():
    slow = RunResult("timeout", "", "", None, 2.0)
    report = run_tests("slow", "python", CASES, ScriptedRunner({"slow": [slow] * 3}))
    assert report.passed == 0 and report.cases[0].status == "timeout"


def class_table():
    right, wrong_a, wrong_b = ["6", "5", "4"], ["3", "0", "-6"], ["7", "6", "5"]
    return {f"ok{i}": right for i in range(6)} | {"skip1": wrong_a, "skip2": wrong_a,
                                                 "plus": wrong_b}  # fmt: skip


def run_fake_class(expected=EXPECTED):
    table = class_table()
    subs = [(name, name, "python") for name in table]
    return run_class(subs, INPUTS, ScriptedRunner(table), expected=expected)


def test_same_rare_wrong_answers_are_strong_evidence():
    evidence = compare_behaviour("skip1", "skip2", run_fake_class())
    assert evidence.shared_mistakes == [0, 1, 2]
    assert evidence.identical == 3 and evidence.tests == 3
    assert evidence.rarity == pytest.approx(2 / 9)  # 2 of 9 submissions give these answers
    assert evidence.strength > 0


def test_correct_answers_in_common_are_not_mistakes():
    evidence = compare_behaviour("ok0", "ok1", run_fake_class())
    assert evidence.identical == 3 and evidence.shared_mistakes == [] and evidence.strength == 0


def test_different_mistakes_are_not_shared():
    assert compare_behaviour("skip1", "plus", run_fake_class()).shared_mistakes == []


def test_class_majority_is_used_when_no_answers_are_given():
    run = run_fake_class(expected=None)
    assert run.reference == "class majority"
    assert compare_behaviour("skip1", "skip2", run).shared_mistakes == [0, 1, 2]


def test_without_answers_or_a_majority_nothing_is_called_a_mistake():
    table = {"a": ["1", "2", "3"], "b": ["1", "2", "3"], "c": ["9", "9", "9"]}
    run = run_class([(k, k, "python") for k in table], INPUTS, ScriptedRunner(table), expected=None)
    assert run.reference is None
    evidence = compare_behaviour("a", "b", run)
    assert evidence.identical == 3 and evidence.shared_mistakes == []


def test_shared_timeouts_are_not_counted_as_shared_mistakes():
    slow = RunResult("timeout", "", "", None, 2.0)
    table = {f"ok{i}": ["6", "5", "4"] for i in range(3)} | {"t1": [slow] * 3, "t2": [slow] * 3}
    run = run_class([(k, k, "python") for k in table], INPUTS, ScriptedRunner(table), EXPECTED)
    assert compare_behaviour("t1", "t2", run).shared_mistakes == []


def test_same_mistake_across_languages_is_found_by_really_running_the_code():
    if toolchain_missing("cpp"):
        pytest.skip("g++ not installed")
    subs = [("p_ok.py", SUM["python"], "python"), ("c_ok.c", SUM["c"], "c"),
            ("skip.py", SKIPS_LAST["python"], "python"), ("skip.cpp", SKIPS_LAST["cpp"], "cpp"),
            ("plus.py", PLUS_ONE, "python"), ("loop.py", FOREVER, "python")]  # fmt: skip
    runner = SubprocessRunner(trusted=True, limits=Limits(seconds=1))
    run = run_class(subs, INPUTS, runner, expected=EXPECTED)
    assert run.reports["c_ok.c"].passed == 3 and run.reports["loop.py"].passed == 0
    evidence = compare_behaviour("skip.py", "skip.cpp", run)
    assert evidence.shared_mistakes == [0, 1, 2]
