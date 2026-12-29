"""The functions the website calls: JSON in, JSON out.

A class is analysed in steps, so that several browser workers can share the work:

    prepare_slice (each worker, its share of the files)
    load          (every worker, everyone's slices)
    compare_range (each worker, ranges of pairs)
    finish        (one worker, everyone's ranges)

Earlier classes, if the teacher chose any, come after that and change nothing above:

    load_earlier    (every worker, the earlier submissions' slices)
    compare_earlier (each worker, ranges of pairs of one new and one earlier submission)
    finish_earlier  (one worker, everyone's ranges)

The byte strings passed between steps are pickles. They only ever travel between the
workers of one run: nothing saved, opened or uploaded may be passed to `load` or `finish`.

Students are called ⟦A⟧ and ⟦B⟧ in explanations. The page fills in the names, so a printed
report can hide one without calling the engine again.
"""

import json
import pickle
from bisect import bisect_left
from collections import defaultdict
from dataclasses import replace
from datetime import UTC, datetime

from . import __version__, classtest, pipeline, prose
from .batch import (
    MIN_STANDOUT_CLASS,
    REVIEW_SCORE,
    REVIEW_STANDOUT,
    Submission,
    choose_pairs,
    prepare_submission,
)
from .batch import finish as rank
from .direction import Profile, estimate_direction
from .explain import LANGUAGES, _band, _direction_reason, explain
from .graph import groups
from .parsing import detect_language
from .similarity import NOTHING_COMMON, compare

A, B = "⟦A⟧", "⟦B⟧"
THRESHOLDS = [round(0.30 + 0.05 * i, 2) for i in range(14)]  # steps of the groups slider
MAX_DETAILS = 200  # pairs explained in advance; the rest are explained when opened

_class = {"prepared": [], "failed": {}, "profiles": {}, "files": {}, "chosen": [], "method": "",
          "earlier": []}


def prepare_slice(request):
    asked = json.loads(request)
    prepare = _reader(asked)
    done = []  # (name, Prepared or Prose, Profile, files) or (name, reason)
    for item in asked["submissions"]:
        try:
            prepared, profile = prepare(item)
            _flatten(prepared)
            done.append((item["name"], prepared, profile, _files(item, prepared)))
        except ValueError as error:
            done.append((item["name"], str(error)))
    return pickle.dumps(done)


def _reader(asked):
    """What turns one submission into (Prepared, Profile), or for essays (Prose, Profile)."""
    if asked.get("kind") == "text":
        given = [f["text"] for f in asked.get("starter", [])]
        return lambda item: _essay(item, given)
    starter = _starter(asked.get("starter", []))
    return lambda item: prepare_submission(_submission(item), starter)


def _essay(item, given):
    text = prose.prepare_text({f["path"]: f["text"] for f in item["files"]}, given)
    return text, Profile(item["name"], "text", _time(item["submittedAt"]), text)


def _compare(one, two):
    if isinstance(one, prose.Prose):
        return prose.compare_texts(one, two)
    return compare(one, two, NOTHING_COMMON)


def _flatten(prepared):
    """Take the trees apart. Comparing needs each node's lines, never its children, and
    pickling a deeply nested tree overflows the small stack a browser gives Python."""
    for view in (prepared, prepared.expanded):
        for entry in view.tree.entries if hasattr(view, "tree") else ():
            entry.node.children = []


def load(parts):
    """Take in every worker's slice, in class order."""
    done = [entry for part in parts for entry in pickle.loads(bytes(part))]
    ready = [entry for entry in done if len(entry) == 4]
    _class["failed"] = {entry[0]: entry[1] for entry in done if len(entry) == 2}
    _class["prepared"] = [(name, prepared) for name, prepared, _, _ in ready]
    _class["profiles"] = {name: profile for name, _, profile, _ in ready}
    _class["files"] = {name: files for name, _, _, files in ready}
    _class["method"], _class["chosen"] = choose_pairs(
        [p for _, p in _class["prepared"]], NOTHING_COMMON
    )
    return json.dumps({"pairs": len(_class["chosen"]), "method": _class["method"]})


def compare_range(start, end):
    programs = [p for _, p in _class["prepared"]]
    return pickle.dumps(
        [_compare(programs[i], programs[j]) for i, j in _class["chosen"][start:end]]
    )


def finish(chunks):
    comparisons = [c for chunk in chunks for c in pickle.loads(bytes(chunk))]
    result = rank(_class["prepared"], _class["failed"], _class["profiles"], _class["chosen"],
                  comparisons, NOTHING_COMMON, _class["method"], 0.0)  # fmt: skip
    to_review = result.to_review()
    review = {(p.a, p.b) for p in to_review}
    files, profiles = _class["files"], _class["profiles"]
    percentile = {(p.a, p.b): result.percentile(p.comparison.score) for p in result.pairs}
    return _json({
        "engineVersion": __version__,
        "analysed": [name for name, _ in _class["prepared"]],
        "failed": result.failed,
        "totalPairs": result.total_pairs,
        "compared": result.compared,
        "method": result.method,
        "pairs": [{"a": p.a, "b": p.b, "score": p.comparison.score, "standout": p.standout,
                   "percentile": percentile[p.a, p.b], "review": (p.a, p.b) in review}
                  for p in result.pairs],
        "groups": {f"{t:.2f}": groups(result, t) for t in THRESHOLDS},
        "details": {
            _json([p.a, p.b]): _detail(
                profiles[p.a], profiles[p.b], p.comparison, percentile[p.a, p.b], p.standout,
                files[p.a], files[p.b],
            )
            for p in to_review[:MAX_DETAILS]
        },
    })  # fmt: skip


def load_earlier(parts, class_of):
    """`class_of` is JSON: which earlier class each submission belongs to, by its name."""
    done = [entry for part in parts for entry in pickle.loads(bytes(part)) if len(entry) == 4]
    class_of = json.loads(class_of)
    _class["earlier"] = [(name, prepared, profile, files, class_of[name])
                         for name, prepared, profile, files in done]  # fmt: skip
    return json.dumps({"pairs": len(_class["earlier"]) * len(_class["prepared"])})


def _earlier_pair(at):
    """(index of the new submission, index of the earlier one); never two earlier ones."""
    return divmod(at, len(_class["earlier"]))


def compare_earlier(start, end):
    out = []
    for at in range(start, end):
        i, j = _earlier_pair(at)
        out.append(_compare(_class["prepared"][i][1], _class["earlier"][j][1]))
    return pickle.dumps(out)


def finish_earlier(chunks):
    """The pairs to review, by the class's own rule: a real score that is also unusual for both
    programs. The usual is taken over each earlier class apart, so that a class that did
    another task doesn't make an honest pair look unusual."""
    comparisons = [c for chunk in chunks for c in pickle.loads(bytes(chunk))]
    new, earlier = _class["prepared"], _class["earlier"]
    found = []
    for which in sorted({e[4] for e in earlier}):
        rows = [(i, j, c) for at, c in enumerate(comparisons)
                for i, j in [_earlier_pair(at)] if earlier[j][4] == which]  # fmt: skip
        members = sum(e[4] == which for e in earlier)
        ranked = sorted(c.score for *_, c in rows)
        of_new, of_old = defaultdict(float), defaultdict(float)
        for i, j, c in rows:
            of_new[i] += c.score / members
            of_old[j] += c.score / len(new)
        for i, j, c in rows:
            above = c.score - max(of_new[i], of_old[j])
            standout = above if min(members, len(new)) >= MIN_STANDOUT_CLASS else None
            if c.score >= REVIEW_SCORE and (standout is None or standout >= REVIEW_STANDOUT):
                found.append((i, j, c, standout, bisect_left(ranked, c.score) / len(ranked)))
    found.sort(key=lambda f: (-(f[3] or 0.0), -f[2].score, new[f[0]][0], earlier[f[1]][0]))
    pairs, details = [], {}
    for i, j, c, standout, percentile in found[:MAX_DETAILS]:
        name, (other, _, profile, files, _) = new[i][0], earlier[j]
        pairs.append({"a": name, "b": other, "score": c.score, "standout": standout,
                      "percentile": percentile, "review": True})  # fmt: skip
        detail = _detail(_class["profiles"][name], profile, c, percentile, standout,
                         _class["files"][name], files)  # fmt: skip
        for reason in detail["reasons"]:
            reason["text"] = reason["text"].replace("in this class", "between the two classes")
        details[_json([name, other])] = detail
    return _json({"compared": len(comparisons), "found": len(found), "pairs": pairs,
                  "details": details})  # fmt: skip


def explain_pair(request):
    """The detail of one pair, worked out again from its two submissions."""
    asked = json.loads(request)
    prepare = _reader(asked)
    (one, a), (two, b) = (prepare(asked[s]) for s in "ab")
    return _json(_detail(a, b, _compare(one, two), asked["percentile"],
                         asked["standout"], _files(asked["a"], one), _files(asked["b"], two)))  # fmt: skip


def compare_pair(request):
    """Two programs, for the Similarity and Cross-Language Check: the score, its signals as the
    page shows them (structure; token order = tiling and fingerprints by their weights), the
    detail, and per side a problem (nothing to compare) or a warning (a syntax error)."""
    asked = json.loads(request)
    starter = _starter(asked.get("starter", []))
    ready, problems, warnings = {}, {}, {}
    for side in "ab":
        item = asked[side]
        try:
            if not any(f["text"].strip() for f in item["files"]):
                raise ValueError("This program is empty")
            ready[side] = prepare_submission(_submission(item), starter)
        except ValueError as error:
            problems[side] = str(error)
            continue
        if not ready[side][0].ids:  # identical or not, there is nothing to say about it
            problems[side] = ("Nothing to compare: it holds only comments, or code that has no "
                              "effect")  # fmt: skip
            continue
        program = ready[side][0].program
        if program.has_errors:
            name = LANGUAGES.get(program.language, program.language)
            warnings[side] = (f"Parts of this program don't read as {name}. Check the language, "
                              "or look for a syntax error: what can't be read is left out.")  # fmt: skip
    if problems:
        return _json({"score": None, "signals": None, "detail": None, "problems": problems,
                      "warnings": warnings})  # fmt: skip
    (one, a), (two, b) = ready["a"], ready["b"]
    comparison = compare(one, two, NOTHING_COMMON)
    detail = _detail(a, b, comparison, None, None, _files(asked["a"], one), _files(asked["b"], two))
    return _json({"score": comparison.score, "signals": _signals(comparison),
                  "detail": detail, "problems": {}, "warnings": warnings})  # fmt: skip


def compare_essays(request):
    """Two texts, for Text Similarity; the answer has the form of compare_pair's."""
    asked = json.loads(request)
    ready, problems = {}, {}
    for side in "ab":
        try:
            ready[side] = _essay(asked[side], [f["text"] for f in asked.get("starter", [])])
        except ValueError as error:
            problems[side] = str(error)
    if problems:
        return _json({"score": None, "signals": None, "detail": None, "problems": problems, "warnings": {}})
    (one, a), (two, b) = ready["a"], ready["b"]
    comparison = _compare(one, two)
    detail = _detail(a, b, comparison, None, None, None, None)
    return _json({"score": comparison.score, "signals": detail["signals"], "detail": detail,
                  "problems": {}, "warnings": {}})  # fmt: skip


def _json(value):
    """Compact, like JSON.stringify, so that pair keys are spelled the same on both sides."""
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def _starter(files):
    return [(f["text"], detect_language(f["path"])) for f in files if detect_language(f["path"])]


def _submission(item):
    files = {f["path"]: f["text"] for f in item["files"]}
    known = {path: text for path, text in files.items() if detect_language(path)}
    if not known:
        raise ValueError("No supported source files in this submission")
    at = _time(item["submittedAt"])
    if len(known) == 1:
        [(path, text)] = known.items()
        return Submission(item["name"], text, detect_language(path), at)
    return Submission(item["name"], files, None, at)


def _time(text):
    at = datetime.fromisoformat(text) if text else None
    return at.replace(tzinfo=UTC) if at and at.tzinfo is None else at


def _files(item, prepared):
    """Which lines of the joined program belong to which file."""
    if isinstance(prepared, prose.Prose):
        return None  # a text's own description says it
    spans = prepared.program.files
    if not spans:  # a single file
        [file] = [f for f in item["files"] if detect_language(f["path"])]
        spans = [(file["path"], 1, file["text"].count("\n") + 1)]
    return [{"path": path, "first": first, "last": last} for path, first, last in spans]


def _detail(a, b, comparison, percentile, standout, files_a, files_b):
    a, b = replace(a, name=A), replace(b, name=B)
    direction = estimate_direction(a, b, comparison)
    if isinstance(a.prepared, prose.Prose):
        timeline = _direction_reason(direction).text if direction.evidence else None
        return prose.describe(a.prepared, b.prepared, comparison, _band, percentile, standout, timeline)
    # Only the submission times are facts; no benchmark supports the other hints.
    direction = replace(
        direction, evidence=[e for e in direction.evidence if e.name == "timestamps"]
    )
    found = explain(a, b, comparison, direction, percentile=percentile, standout=standout)
    return {
        "summary": found.summary,
        "reasons": [{"code": r.code, "text": r.text, "a": r.a_lines, "b": r.b_lines}
                    for r in found.reasons],
        "regions": [{"a": r.a_spans, "b": r.b_spans, "size": r.size}
                    for r in comparison.regions if r.kind == "sequence"],
        "filesA": files_a,
        "filesB": files_b,
        "signals": _signals(comparison),
    }  # fmt: skip


def _signals(comparison):
    """The parts of the score as the page shows them: token order is tiling and fingerprints
    together, by their weights; structure is None for programs too small for it; `added` is
    what shared comments and messages put on top of the two."""
    weights, signals = comparison.weights, comparison.signals
    token_weight = weights["tiling"] + weights["fingerprints"]
    tokens = (weights["tiling"] * signals["tiling"]
              + weights["fingerprints"] * signals["fingerprints"]) / token_weight  # fmt: skip
    return {"structure": signals["structure"] if weights["structure"] else None, "tokens": tokens,
            "added": comparison.score - comparison.structural}  # fmt: skip


def starter_lines(request):
    """Which lines of one program the starter code removes."""
    asked = json.loads(request)
    path, text = asked["file"]["path"], asked["file"]["text"]
    language = detect_language(path)
    if language is None:
        return _json({"problem": "This file type is not supported"})
    try:
        removed, code = pipeline.starter_lines(text, language, _starter(asked["starter"]))
    except (ValueError, RecursionError) as error:
        return _json({"problem": str(error)})
    return _json({"removed": removed, "code": code})


# ---- the Code Tester ---------------------------------------------------------------


def check_tests(settings):
    return _json(classtest.check_tests(json.loads(settings)))


def make_inputs(request):
    asked = json.loads(request)
    return _json(classtest.make_inputs(asked["spec"], asked["count"]))


def judge_tests(request):
    asked = json.loads(request)
    return _json(classtest.judge(asked["settings"], asked["runs"]))
