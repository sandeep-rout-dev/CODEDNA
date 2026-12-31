"""Judges what a class's programs did on the teacher's tests, and finds shared mistakes.

It never runs anything: it reads what the sealed area reported (see sandbox.py). Two
programs giving the same correct answer mean nothing. The same *wrong* answer is worth a
look when few others in the class gave it, and one misunderstanding can still explain it.
"""

import ast
import math
import re
import unicodedata
from collections import Counter, defaultdict
from decimal import Decimal
from itertools import combinations

from .behaviour import MIN_MAJORITY_CLASS, normalise_output
from .inputs import SpecError, generate
from .sandbox import PRINTED_INSTEAD, RETURNED_NOTHING, shown

RARE = 1 / 4  # a shared wrong answer counts when at most this share of the class gave it
USES_LONG = "uses long"  # from the runner for C and C++
QUOTED = 40  # characters of an answer shown in a reason
MAX_INPUT = 64_000
NUMBER = re.compile(r"(?<![\w.])[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?")
WHOLE = re.compile(r"([-+]?\d+)\.(\d*?)0+")  # trailing zeros after the point


# ---- before running ----------------------------------------------------------------


def check_tests(settings):
    """Problems the teacher should fix first, at most one per test."""
    problems = []
    for i, test in enumerate(settings["tests"]):
        message, expected = None, _expected(test)
        if settings["kind"] == "function":
            if not _is_call(test["input"]):
                message = "Write a call with plain values, such as average([10, 20, 30])"
            elif expected is not None and _value(expected) is None:
                message = "Write a plain value, such as 20, 'yes' or [1, 2]"
        wordy = settings["numbersOnly"] and expected is not None and not NUMBER.search(expected)
        if wordy and not message:
            message = "Comparing numbers only needs a number in the expected answer"
        if message:
            problems.append({"test": i, "message": message})
    return problems


def _expected(test):
    """The teacher's answer. Only spaces can't be seen, so they count as no answer."""
    return test["expected"] if (test["expected"] or "").strip() else None


def _is_call(text):
    try:
        call = ast.parse(text.strip(), mode="eval").body
        if not isinstance(call, ast.Call) or not isinstance(call.func, ast.Name):
            return False
        if any(k.arg is None for k in call.keywords):
            return False
        for value in [*call.args, *(k.value for k in call.keywords)]:
            ast.literal_eval(value)
    except (ValueError, SyntaxError, TypeError, RecursionError, MemoryError):
        return False
    return True


def _value(text):
    """A plain value as the driver writes it, or None if it isn't one."""
    try:
        return shown(ast.literal_eval(text.strip()))
    except (ValueError, SyntaxError, TypeError, RecursionError, MemoryError):
        return None


def make_inputs(spec, count):
    try:
        inputs = generate(spec, count)
    except SpecError as error:
        return {"problem": str(error)}
    if any(len(text) > MAX_INPUT for text in inputs):
        return {"problem": "These inputs would be too long. Use smaller numbers."}
    return {"inputs": inputs}


# ---- right or wrong ----------------------------------------------------------------


def judge(settings, runs):
    """`runs` is what the sealed area reported: [{"name", "main", "cases"}]."""
    tests = settings["tests"]
    forms = {run["name"]: [_form(c, settings) for c in run["cases"]] for run in runs}
    references = [_reference(i, settings, runs, forms) for i in range(len(tests))]
    students = []
    for run in runs:
        cases = []
        for case, reference in zip(run["cases"], references, strict=True):
            passed = _passed(case, reference, settings)
            message = _message(case, run["main"], settings)
            if passed is False and case["detail"] == USES_LONG:
                message = "Wrong. This program uses long, which has 32 bits here, as on Windows. On Linux it has 64"
            cases.append({**case, "passed": passed, "message": message})
        passed = sum(c["passed"] is True for c in cases)
        students.append({"name": run["name"], "cases": cases, "passed": passed})
    return {
        "references": references,
        "students": students,
        "shared": _shared_mistakes(students, forms, references),
    }


def _normal(text, settings):
    """Answers with the same normal form are the same answer."""
    text = normalise_output(text)
    if settings["numbersOnly"]:
        text = " ".join(NUMBER.findall(text))
    lenient = settings["tolerance"] is not None or settings["numbersOnly"]
    if lenient or settings["kind"] == "function":
        text = NUMBER.sub(_whole, text)
    return text


def _whole(match):
    """30.00 is 30, and 2.50 is 2.5."""
    whole = WHOLE.fullmatch(match[0])
    if not whole:
        return match[0]
    if whole[2]:
        return f"{whole[1]}.{whole[2]}"
    return "0" if whole[1] in ("-0", "+0") else whole[1]


def _form(case, settings):
    """Empty when there is no real answer to compare with others."""
    if case["detail"].startswith(PRINTED_INSTEAD):
        return ""
    return _normal(case["output"], settings)


def _reference(i, settings, runs, forms):
    expected = _expected(settings["tests"][i])
    if expected is not None:
        if settings["kind"] == "function":
            expected = _value(expected) or expected
        return {"text": normalise_output(expected), "from": "teacher"}
    if len(runs) < MIN_MAJORITY_CLASS:
        return None
    answers = Counter(
        forms[run["name"]][i]
        for run in runs
        if run["cases"][i]["status"] == "ok" and forms[run["name"]][i]
    )
    for form, count in answers.most_common(1):
        if count * 2 > len(runs):
            return {"text": form, "from": "majority"}
    return None


def _passed(case, reference, settings):
    if reference is None:
        return None
    if case["status"] == "unsupported":
        return None  # we can't go on, which says nothing about the program
    if case["status"] != "ok":
        return False
    if case["detail"] == RETURNED_NOTHING and reference["text"] == "None":
        return True
    return _match(
        _normal(case["output"], settings),
        _normal(reference["text"], settings),
        settings["tolerance"],
    )


def _match(a, b, tolerance):
    """The same text, with numbers differing by at most the tolerance."""
    if a == b:
        return True
    if tolerance is None or NUMBER.split(a) != NUMBER.split(b):
        return False
    return all(
        _near(x, y, tolerance) for x, y in zip(NUMBER.findall(a), NUMBER.findall(b), strict=True)
    )


def _near(x, y, tolerance):
    try:
        if abs(Decimal(x) - Decimal(y)) <= Decimal(str(tolerance)):
            return True
    except ArithmeticError:  # an exponent beyond all reason
        return x == y
    decimals = any(c in x + y for c in ".eE")  # whole numbers are exact, however large
    return decimals and math.isclose(float(x), float(y), rel_tol=1e-9)


# ---- shared mistakes ---------------------------------------------------------------


def _shared_mistakes(students, forms, references):
    gave = defaultdict(list)  # (test, status, answer) -> everyone who gave it, if wrong
    answers = {}  # (name, test) -> that key
    for student in students:
        for i, case in enumerate(student["cases"]):
            form = forms[student["name"]][i]
            if case["passed"] is False and case["status"] in ("ok", "error") and form:
                # A crash counts only with the same error: a shared first line is not a shared mistake.
                error = case["detail"] if case["status"] == "error" else ""
                key = (i, case["status"], form, error)
                gave[key].append(student["name"])
                answers[student["name"], i] = key
    pairs = dict.fromkeys(
        pair
        for names in gave.values()
        if len(names) <= len(students) * RARE
        for pair in combinations(names, 2)
    )
    found = []
    for a, b in pairs:
        same = [
            answers[a, i]
            for i in range(len(references))
            if (a, i) in answers and answers[a, i] == answers.get((b, i))
        ]
        strength = sum(-math.log2(len(gave[key]) / len(students)) for key in same)
        rarest = min(same, key=lambda key: len(gave[key]))
        text = _reason(len(same), rarest, len(gave[rarest]), len(students), references)
        found.append((-strength, a, b, [key[0] for key in same], text))
    found.sort()
    return [{"a": a, "b": b, "tests": tests, "text": text} for _, a, b, tests, text in found]


def _reason(count, rarest, givers, programs, references):
    i, _, answer, _ = rarest
    # Invisible and direction-changing characters could hide or reorder the wording around it.
    answer = " ".join(answer.split())
    answer = "".join(c for c in answer if unicodedata.category(c) not in ("Cc", "Cf"))
    if len(answer) > QUOTED:
        answer = answer[:QUOTED].rstrip() + "…"
    teacher = references[i]["from"] == "teacher"
    judged = "your answers" if teacher else "the answer most programs gave"
    tests = "test" if len(references) == 1 else "tests"
    return (
        f"Both gave the same wrong answer on {count} of {len(references)} {tests}. "
        f'Test {i + 1}: "{answer}", which {givers} of {programs} programs gave. '
        f"Wrong is judged against {judged}. "
        "One misunderstanding can lead to the same mistake."
    )


# ---- wording -----------------------------------------------------------------------


def _message(case, main, settings):
    status, detail = case["status"], case["detail"]
    if status == "not_compiled":
        where = "" if case["path"] in (main, None) else f" of {case['path']}"
        at = f"line {case['line']}{where}: " if case["line"] else ""
        return f"Did not compile: {at}{detail}"
    if status == "ok":
        if detail.startswith(PRINTED_INSTEAD):
            return "Printed the answer instead of returning it: " + detail[len(PRINTED_INSTEAD) :]
        return ""
    if status == "timeout":
        seconds = settings["seconds"]
        return f"Stopped after {seconds} second{'' if seconds == 1 else 's'}"
    if status == "missing_module":
        return f"Needs {detail}, which isn't available here"
    if status == "unsupported":
        return f"Can't be run here: it uses {detail}"
    if status == "missing_function":
        return f"No function named {detail}"
    if status == "error":
        if not case["line"]:
            return detail
        where = "" if case["path"] == main else f" of {case['path']}"
        return f"{detail} (line {case['line']}{where})"
    return {
        "output_limit": "Printed too much",
        "memory": "Used too much memory",
        "more_input": "Asked for more input than the test has",
        "not_tried": "Not tried",
    }[status]
