"""Behaviour: what submissions *do* on the same inputs.

Matching correct answers prove little: every working solution gives them. The useful
signal is two submissions giving the same *wrong* answer, especially one that few others
in the class give. Its strength adds up as -log2(share of the class giving it), so an
answer only 2 of 30 submissions give counts far more than one 15 of 30 give.
"""

import math
from collections import Counter
from dataclasses import dataclass

MIN_MAJORITY_CLASS = 5  # smaller classes cannot define a "majority answer"
MISTAKE_STATUSES = ("ok", "runtime_error")  # timeouts and floods look alike for everyone


def normalise_output(text):
    """Ignore trailing spaces, repeated spaces, line endings and trailing blank lines."""
    lines = [" ".join(line.split()) for line in text.replace("\r\n", "\n").split("\n")]
    while lines and not lines[-1]:
        lines.pop()
    return "\n".join(lines)


@dataclass(frozen=True)
class TestCase:
    __test__ = False  # a data class, not a pytest test

    input: str
    expected: str


@dataclass(frozen=True)
class CaseResult:
    status: str
    output: str  # normalised
    passed: bool | None  # None when there is no reference answer
    seconds: float


@dataclass(frozen=True)
class TestReport:
    __test__ = False

    cases: list

    @property
    def passed(self):
        return sum(c.passed is True for c in self.cases)


def _report(results, references):
    cases = []
    for result, reference in zip(results, references):
        output = normalise_output(result.stdout)
        passed = None if reference is None else (result.status == "ok" and output == reference)
        cases.append(CaseResult(result.status, output, passed, result.seconds))
    return TestReport(cases)


def run_tests(source, language, cases, runner):
    """The teacher test runner: pass or fail for every case."""
    results = runner.run_many(source, language, [c.input for c in cases])
    return _report(results, [normalise_output(c.expected) for c in cases])


@dataclass
class ClassRun:
    inputs: list
    reports: dict  # name -> TestReport
    reference: str | None  # "teacher answers", "class majority" or None
    expected: list  # normalised reference answer per input, or None


def run_class(submissions, inputs, runner, expected=None):
    """Run every (name, source, language) on the same inputs."""
    raw = {name: runner.run_many(src, lang, inputs) for name, src, lang in submissions}
    if expected is not None:
        references, label = [normalise_output(e) for e in expected], "teacher answers"
    else:
        references = _majority(raw, len(inputs))
        label = "class majority" if any(r is not None for r in references) else None
    reports = {name: _report(results, references) for name, results in raw.items()}
    return ClassRun(list(inputs), reports, label, references)


def _majority(raw, tests):
    if len(raw) < MIN_MAJORITY_CLASS:
        return [None] * tests
    references = []
    for i in range(tests):
        outputs = Counter(
            normalise_output(results[i].stdout)
            for results in raw.values()
            if results[i].status == "ok"
        )
        top = outputs.most_common(1)
        references.append(top[0][0] if top and top[0][1] * 2 > len(raw) else None)
    return references


@dataclass(frozen=True)
class BehaviourEvidence:
    tests: int
    identical: int  # tests where both behaved exactly alike
    both_correct: int
    shared_mistakes: list  # indexes of tests with the same wrong answer
    rarity: float  # average share of the class giving those wrong answers (0 if none)
    strength: float  # sum of -log2(share); 0 means no shared mistakes
    reference: str | None


def compare_behaviour(a, b, run):
    ra, rb = run.reports[a], run.reports[b]
    class_size = len(run.reports)
    identical = both_correct = 0
    mistakes, shares = [], []
    for i, (ca, cb) in enumerate(zip(ra.cases, rb.cases)):
        if ca.status != cb.status or ca.output != cb.output:
            continue
        identical += 1
        if ca.passed:
            both_correct += 1
        elif ca.passed is False and ca.status in MISTAKE_STATUSES and ca.output:
            same = sum(
                r.cases[i].status == ca.status and r.cases[i].output == ca.output
                for r in run.reports.values()
            )
            mistakes.append(i)
            shares.append(same / class_size)
    return BehaviourEvidence(
        tests=len(ra.cases),
        identical=identical,
        both_correct=both_correct,
        shared_mistakes=mistakes,
        rarity=sum(shares) / len(shares) if shares else 0.0,
        strength=sum(-math.log2(s) for s in shares),
        reference=run.reference,
    )
