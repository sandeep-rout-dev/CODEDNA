"""The website's interface: a class analysed in steps must equal analyse_batch."""

import json
from datetime import datetime

import pytest
from fixtures import DISGUISED, INDEPENDENT, ORIGINAL, SECOND, UNRELATED
from samples import SAMPLES

from codedna import Submission, analyse_batch, batch, web
from codedna.explain import BANNED
from codedna.graph import build_graph, groups


def person(name, files, at=None):
    return {"name": name, "submittedAt": at,
            "files": [{"path": p, "text": t} for p, t in files.items()]}  # fmt: skip


HELPER = "def total(values):\n    t = 0\n    for v in values:\n        t += v\n    return t\n"
CLASS = [
    person("asha", {"a.py": ORIGINAL}, "2026-03-01T09:00:00Z"),
    person("bilal", {"b.py": DISGUISED}, "2026-03-01T12:00:00Z"),
    person("chitra", {"c.py": SECOND}),
    person("dev", {"d.py": UNRELATED}),
    person("esha", {"Main.java": SAMPLES["gcd"]["java"]}),
    person("farid", {"f.c": SAMPLES["bubble"]["c"]}),
    person("gita", {"util.py": HELPER, "main.py": INDEPENDENT, "notes.txt": "hello"}),
    person("hari", {"report.pdf": "not code"}),
]


def run(people, slices=3, step=5):
    size = -(-len(people) // slices) or 1
    parts = [web.prepare_slice(json.dumps({"submissions": people[i : i + size], "starter": []}))
             for i in range(0, len(people), size)]  # fmt: skip
    count = json.loads(web.load(parts))["pairs"]
    chunks = [web.compare_range(i, min(i + step, count)) for i in range(0, count, step)]
    return json.loads(web.finish(chunks))


def for_batch(people):
    out = []
    for p in people:
        files = {f["path"]: f["text"] for f in p["files"]}
        at = datetime.fromisoformat(p["submittedAt"]) if p["submittedAt"] else None
        out.append(Submission(p["name"], files, submitted_at=at))
    return out


@pytest.fixture(scope="module")
def result():
    return run(CLASS)


def test_steps_match_analyse_batch(result):
    want = analyse_batch(for_batch(CLASS), workers=1)
    assert [(p["a"], p["b"], p["score"], p["standout"]) for p in result["pairs"]] == [
        (p.a, p.b, p.comparison.score, p.standout) for p in want.pairs
    ]
    assert [(p["a"], p["b"]) for p in result["pairs"] if p["review"]] == [
        (p.a, p.b) for p in want.to_review()
    ]
    assert [p["percentile"] for p in result["pairs"]] == [
        want.percentile(p.comparison.score) for p in want.pairs
    ]
    assert result["failed"] == want.failed and list(result["failed"]) == ["hari"]
    assert result["totalPairs"] == want.total_pairs and result["compared"] == want.compared


def test_the_split_does_not_change_the_result(result):
    assert run(CLASS, slices=1, step=1000) == result


def test_groups_cover_every_slider_step(result):
    assert list(result["groups"]) == [f"{0.30 + 0.05 * i:.2f}" for i in range(14)]
    full = analyse_batch(for_batch(CLASS), workers=1)
    assert result["groups"]["0.50"] == groups(full, 0.5)
    assert [r.members for r in build_graph(full, 0.5).rings] == groups(full, 0.5)
    assert any({"asha", "bilal"} <= set(g) for g in result["groups"]["0.30"])


def test_details_use_placeholders_and_never_hint_at_direction(result):
    assert result["details"]
    text = json.dumps(list(result["details"].values()), ensure_ascii=False)
    assert "⟦A⟧" in text and "⟦B⟧" in text
    for name in ("asha", "bilal", "chitra"):
        assert name not in text
    assert "more typical of edited versions" not in text
    assert "was submitted 3.0 hours before" in text
    assert not [word for word in BANNED if word in text.lower()]


def test_explain_pair_equals_the_stored_detail(result):
    people = {p["name"]: p for p in CLASS}
    for key, detail in result["details"].items():
        a, b = json.loads(key)
        pair = next(p for p in result["pairs"] if (p["a"], p["b"]) == (a, b))
        request = {"a": people[a], "b": people[b], "starter": [],
                   "percentile": pair["percentile"], "standout": pair["standout"]}  # fmt: skip
        assert json.loads(web.explain_pair(json.dumps(request))) == detail


def test_project_lines_map_back_to_files():
    request = {"a": CLASS[6], "b": CLASS[0], "starter": [], "percentile": 0.5, "standout": None}
    detail = json.loads(web.explain_pair(json.dumps(request)))
    first = INDEPENDENT.count("\n") + 1
    assert detail["filesA"] == [
        {"path": "main.py", "first": 1, "last": first},
        {"path": "util.py", "first": first + 1, "last": first + 1 + HELPER.count("\n")},
    ]
    assert detail["filesB"] == [{"path": "a.py", "first": 1, "last": ORIGINAL.count("\n") + 1}]


def test_one_bad_file_does_not_stop_the_class(monkeypatch):
    real = batch.normalise

    def flaky(source, *args, **kwargs):
        if "BOOM" in source:
            raise RecursionError
        return real(source, *args, **kwargs)

    monkeypatch.setattr(batch, "normalise", flaky)
    found = run([*CLASS[:3], person("zoya", {"z.py": "BOOM = 1\n"})])
    assert found["failed"] == {"zoya": "Code is too deeply nested to analyse"}
    assert len(found["pairs"]) == 3


def test_starter_code_is_left_out():
    starter = [{"path": "given.py", "text": ORIGINAL}]
    parts = [web.prepare_slice(json.dumps({"submissions": CLASS[:2], "starter": starter}))]
    web.load(parts)
    score = json.loads(web.finish([web.compare_range(0, 1)]))["pairs"][0]["score"]
    assert score < run(CLASS[:2])["pairs"][0]["score"]


@pytest.mark.parametrize("people", [[], CLASS[:1], CLASS[7:]])
def test_one_or_no_submissions_gives_no_pairs(people):
    found = run(people)
    assert found["pairs"] == [] and found["details"] == {}
    assert found["analysed"] == [p["name"] for p in people if p["name"] != "hari"]


def test_mixed_time_zones_do_not_fail():
    people = [person("a", {"a.py": ORIGINAL}, "2026-03-01T09:00:00"),
              person("b", {"b.py": DISGUISED}, "2026-03-01T12:00:00Z")]  # fmt: skip
    assert len(run(people)["pairs"]) == 1


def test_the_engine_version_is_recorded(result):
    import codedna

    assert result["engineVersion"] == codedna.__version__ == "0.2.0"


def test_a_submission_without_source_files_says_so():
    found = run([*CLASS[:2], person("ira", {})])
    assert found["failed"] == {"ira": "No supported source files in this submission"}


def test_nothing_nested_is_passed_between_workers():
    """Pickling a deep tree overflows the small stack a browser gives Python."""
    import pickle

    deep = "x = " + "lambda a: " * 450 + "1\n"
    part = web.prepare_slice(json.dumps({"submissions": [person("a", {"a.py": deep}), CLASS[6]], "starter": []}))
    for _, prepared, _, _ in pickle.loads(part):
        for view in (prepared, prepared.expanded):
            assert view is None or not any(e.node.children for e in view.tree.entries)
