"""Estimate which of two similar submissions is the earlier version.

This is an estimate for a person to weigh, never a finding. Each piece of evidence adds
log-odds (positive favours the first file as the source):

| Evidence        | Why it points one way                                             | Weight         |
|-----------------|-------------------------------------------------------------------|----------------|
| timestamps      | an earlier submission is somewhat more likely to be the original  | 1.0            |
| no-effect code  | unused values and dead branches are typical of edited versions    | 0.8 each, ±3   |
| extra material  | the derived version usually carries more unmatched additions     | 1.0 x share    |

The weights are provisional and hand-set; Phase 6 measures them against the
"earliest is original" baseline on data where the true original is known.
"""

import math
from dataclasses import dataclass
from datetime import datetime

CAP = 0.95  # never more certain than this
DECIDE = 0.6  # below this, the direction is reported as undetermined
TIME_WEIGHT = 1.0
MIN_GAP_SECONDS = 60
NO_EFFECT_WEIGHT = 0.8
NO_EFFECT_LIMIT = 3
EXTRA_WEIGHT = 1.0


@dataclass(frozen=True)
class Profile:
    """One submission as the later phases see it."""

    name: str
    language: str
    submitted_at: datetime | None
    prepared: object


@dataclass(frozen=True)
class Evidence:
    name: str
    favours: str  # the submission this evidence suggests is the source
    weight: float  # log-odds, always positive
    text: str


@dataclass(frozen=True)
class Direction:
    source: str | None  # None when undetermined
    target: str | None
    confidence: float  # probability of the stated direction, 0.5 to CAP
    log_odds: float  # evidence that the FIRST submission given is the source
    evidence: list


def _gap(seconds):
    hours = seconds / 3600
    return f"{hours:.1f} hours" if hours >= 1 else f"{round(seconds / 60)} minutes"


def _plural(n, word):
    return f"{n} {word}" + ("" if n == 1 else "s")


def estimate_direction(a, b, comparison):
    items = []  # (name, log-odds for a, text)

    if a.submitted_at and b.submitted_at:
        seconds = (b.submitted_at - a.submitted_at).total_seconds()
        if abs(seconds) >= MIN_GAP_SECONDS:
            first, second = (a, b) if seconds > 0 else (b, a)
            text = f"{first.name} was submitted {_gap(abs(seconds))} before {second.name}."
            items.append(("timestamps", math.copysign(TIME_WEIGHT, seconds), text))

    na, nb = len(a.prepared.program.removed), len(b.prepared.program.removed)
    if na != nb:
        more = b if nb > na else a
        diff = max(-NO_EFFECT_LIMIT, min(NO_EFFECT_LIMIT, nb - na))
        text = (
            f"{more.name} has {_plural(max(na, nb), 'piece')} of code with no effect, against "
            f"{min(na, nb)}; such code is more typical of edited versions than first drafts."
        )
        items.append(("no_effect_code", NO_EFFECT_WEIGHT * diff, text))

    if comparison.shared_tokens and a.prepared.ids and b.prepared.ids:
        extra_a = 1 - comparison.shared_tokens / len(a.prepared.ids)
        extra_b = 1 - comparison.shared_tokens / len(b.prepared.ids)
        weight = EXTRA_WEIGHT * (extra_b - extra_a)
        if abs(weight) >= 0.05:
            more = b if weight > 0 else a
            share = max(extra_a, extra_b)
            text = (
                f"{share:.0%} of {more.name} is outside the matching regions, more than the "
                f"other file; additions are more typical of a later version."
            )
            items.append(("extra_material", weight, text))

    log_odds = sum(w for _, w, _ in items)
    p = min(CAP, max(1 - CAP, 1 / (1 + math.exp(-log_odds))))
    confidence = max(p, 1 - p)
    source, target = (a.name, b.name) if p >= 0.5 else (b.name, a.name)
    if confidence < DECIDE:
        source = target = None
    evidence = [
        Evidence(name, a.name if w > 0 else b.name, abs(w), text) for name, w, text in items
    ]
    return Direction(source, target, confidence, log_odds, evidence)
