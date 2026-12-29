"""Plain-language reasons for a score, built only from measured evidence.

The wording describes similarity and leaves every judgement to a person. Words that
state a verdict are banned, and a test checks every explanation against this list.
"""

from collections import Counter, defaultdict
from dataclasses import dataclass, field

from .pipeline import locate

BANNED = ("cheat", "plagiar", "copied", "copying", "guilt", "stole", "steal", "dishonest",
          "fraud", "proof", "proves")  # fmt: skip
LANGUAGES = {"c": "C", "cpp": "C++", "java": "Java", "python": "Python",
             "javascript": "JavaScript", "typescript": "TypeScript", "tsx": "TypeScript",
             "csharp": "C#", "go": "Go", "php": "PHP", "kotlin": "Kotlin"}  # fmt: skip
SHORT = 40  # tokens; below this, chance similarity is common
RELEVANT = 0.4  # explain the details of pairs at least this similar
MAX_LINES = 5


@dataclass(frozen=True)
class Reason:
    code: str  # stable identifier for the interface (icon, filter)
    text: str
    a_lines: list = field(default_factory=list)
    b_lines: list = field(default_factory=list)


@dataclass(frozen=True)
class Explanation:
    summary: str
    reasons: list


def _band(score):
    if score >= 0.7:
        return "High similarity"
    if score >= RELEVANT:
        return "Moderate similarity"
    if score >= 0.15:
        return "Some similarity"
    return "Little similarity"


def _ranges(spans):
    return ", ".join(f"{s}" if s == e else f"{s}-{e}" for s, e in spans)


def _where(program, spans):
    """"lines 3, 13-14", or per file for a project, whose files are joined when compared."""
    by_file = defaultdict(list)
    for first, last in spans:
        name, start = locate(program, first) if len(program.files) > 1 else (None, first)
        by_file[name].append((start, start + last - first))
    parts = []
    for name, found in by_file.items():
        plural = "s" if len(found) > 1 or found[0][0] != found[0][1] else ""
        parts.append(f"{name + ' ' if name else ''}line{plural} {_ranges(found)}")
    return "; ".join(parts)


def _loops(counts):
    parts = [f"{n} {form} loop" + ("s" if n > 1 else "") for form, n in sorted(counts.items())]
    return " and ".join(parts)


def explain(a, b, comparison, direction=None, common_ignored=False, behaviour=None,
            percentile=None, standout=None):
    """Explain one pair. `a` and `b` are direction.Profile objects; `behaviour` is an
    optional behaviour.BehaviourEvidence from running both on the same inputs; `percentile`
    is the share of the class's pairs that score lower (BatchResult.percentile), and
    `standout` how far the pair rises above its files' usual score (Pair.standout)."""
    s = comparison.score
    summary = (
        f"{_band(s)} ({s:.2f}) between {a.name} and {b.name}. "
        "The evidence below is for a person to review; it is not a judgement."
    )
    reasons = []
    pa, pb = a.prepared.program, b.prepared.program

    sequences = [r for r in comparison.regions if r.kind == "sequence"]
    if sequences:
        share_a, share_b = comparison.coverage
        top = sequences[:MAX_LINES]
        reasons.append(Reason(
            "regions",
            f"{len(sequences)} matching region{'s cover' if len(sequences) > 1 else ' covers'} "
            f"{share_a:.0%} of {a.name} and {share_b:.0%} of {b.name}.",
            [s for r in top for s in r.a_spans], [s for r in top for s in r.b_spans],
        ))  # fmt: skip

    if comparison.expanded:
        reasons.append(Reason(
            "helpers_expanded",
            "The match is stronger once helper functions are written out where they are "
            "called: similar code divided into functions differently.",
        ))  # fmt: skip
    for kind, label in (("messages", "Printed messages"), ("comments", "Comments")):
        if comparison.text.get(kind, 0) >= 0.5:
            reasons.append(Reason(
                f"same_{kind}", f"{label} use much of the same wording in both files."
            ))

    tiling, structure = comparison.signals["tiling"], comparison.signals["structure"]
    if structure >= 0.5 and structure - tiling >= 0.05:
        reasons.append(Reason(
            "reordered",
            f"The structure matches more closely ({structure:.0%}) than the order of "
            f"statements does ({tiling:.0%}): similar code arranged in a different order.",
        ))  # fmt: skip

    if a.language != b.language:
        reasons.append(Reason(
            "cross_language",
            f"Written in {LANGUAGES.get(a.language, a.language)} and "
            f"{LANGUAGES.get(b.language, b.language)}, so compared by structure, not text.",
        ))  # fmt: skip

    if s >= RELEVANT:
        reasons += _detail_reasons(a, b, pa, pb)

    if s >= 0.15:
        for profile, program, side in ((a, pa, "a"), (b, pb, "b")):
            if program.removed:
                spans = [(r.start_line, r.end_line) for r in program.removed]
                n = len(spans)
                reasons.append(Reason(
                    "no_effect_code",
                    f"{profile.name} contains {n} piece{'s' if n > 1 else ''} of code with "
                    f"no effect ({_where(program, spans)}); it was "
                    "ignored when comparing.",
                    spans if side == "a" else [], spans if side == "b" else [],
                ))  # fmt: skip

    smallest = min(len(a.prepared.ids), len(b.prepared.ids))
    if smallest < SHORT:
        reasons.append(Reason(
            "short",
            f"At least one program is short ({smallest} structural tokens). Short "
            "solutions to the same task often look alike by chance.",
        ))  # fmt: skip

    if common_ignored:
        reasons.append(Reason(
            "common_ignored",
            "Code that most of the class wrote was left out of this score.",
        ))  # fmt: skip

    if percentile is not None:
        reasons.append(Reason(
            "class_context",
            f"This pair scores higher than {percentile:.0%} of the pairs in this class. "
            "Similar short solutions raise every score in a class, so the rank matters "
            "as much as the number.",
        ))  # fmt: skip
    if standout is not None:
        if standout >= 0.3:
            text = f"This is {standout:.2f} above what these two files usually score in this class."
        else:
            text = ("These files score about as high against many others in this class, so the "
                    "similarity may simply come from the task.")  # fmt: skip
        reasons.append(Reason("stands_out" if standout >= 0.3 else "usual_for_class", text))
    if behaviour is not None and behaviour.tests:
        reasons.append(_behaviour_reason(behaviour))
    if direction is not None and direction.evidence:
        reasons.append(_direction_reason(direction))
    return Explanation(summary, reasons)


REFERENCES = {
    "teacher answers": "judged against the teacher's answers",
    "class majority": "judged against the answer most of the class gives",
}


def _behaviour_reason(evidence):
    if evidence.shared_mistakes:
        k, m = len(evidence.shared_mistakes), evidence.tests
        tests = ", ".join(str(i + 1) for i in evidence.shared_mistakes)
        return Reason(
            "shared_mistakes",
            f"Both give the same wrong answer on {k} of {m} tests (test{'s' if k > 1 else ''} "
            f"{tests}; {REFERENCES.get(evidence.reference, 'no reference')}). On average only "
            f"{evidence.rarity:.0%} of the class gives these answers.",
        )
    return Reason(
        "same_behaviour",
        f"Same output on {evidence.identical} of {evidence.tests} tests. "
        f"{evidence.both_correct} of these are correct answers, which any working solution "
        "gives, so this alone is weak evidence.",
    )


def _detail_reasons(a, b, pa, pb):
    reasons = []
    union = pa.names | pb.names
    if union:
        shared = len(pa.names & pb.names) / len(union)
        if shared <= 0.3:
            reasons.append(Reason(
                "names_differ",
                ("No identifier names appear in both" if not shared else
                 f"Only {shared:.0%} of identifier names appear in both")
                + ", so the matching parts use different names.",
            ))  # fmt: skip
        elif shared >= 0.7:
            reasons.append(Reason(
                "names_shared", f"{shared:.0%} of identifier names appear in both files."
            ))
    if pa.loops and pb.loops and Counter(pa.loops) != Counter(pb.loops):
        reasons.append(Reason(
            "loop_form",
            f"{a.name} uses {_loops(pa.loops)}; {b.name} uses {_loops(pb.loops)}. "
            "CodeDNA treats these loop forms as equivalent.",
        ))  # fmt: skip
    return reasons


def _direction_reason(direction):
    """The observed facts only: estimating who came first did not beat the timestamps."""
    facts = " ".join(e.text for e in direction.evidence)
    return Reason("timeline", f"{facts} This does not show who wrote the code first.")
