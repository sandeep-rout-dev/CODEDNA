"""This year's class beside earlier ones."""

import json

import pytest
from fixtures import DISGUISED, INDEPENDENT, ORIGINAL, SECOND, UNRELATED
from samples import SAMPLES
from test_web import person, run

from codedna import web
from codedna.explain import BANNED

NEW = [person("asha", {"a.py": ORIGINAL}), person("bilal", {"b.py": SECOND}),
       person("chitra", {"c.py": SAMPLES["gcd"]["python"]}), person("dev", {"d.py": UNRELATED}),
       person("esha", {"e.c": SAMPLES["search"]["c"]})]  # fmt: skip
OLD = [person("asha (2025)", {"x.py": DISGUISED}), person("omar (2025)", {"o.py": DISGUISED}),
       person("pia (2025)", {"p.java": SAMPLES["bubble"]["java"]}),
       person("ravi (2025)", {"r.py": INDEPENDENT}), person("sana (2025)", {"s.txt": "not code"}),
       person("tara (2025)", {"t.js": SAMPLES["bubble"]["javascript"]})]  # fmt: skip


def earlier(old, class_of=None, step=4):
    part = web.prepare_slice(json.dumps({"submissions": old, "starter": []}))
    names = class_of or {p["name"]: 0 for p in old}
    count = json.loads(web.load_earlier([part], json.dumps(names)))["pairs"]
    chunks = [web.compare_earlier(i, min(i + step, count)) for i in range(0, count, step)]
    return json.loads(web.finish_earlier(chunks))


@pytest.fixture(scope="module")
def found():
    main = run(NEW)
    return main, earlier(OLD)


def test_a_match_with_an_earlier_class_is_found(found):
    _, result = found
    assert {(p["a"], p["b"]) for p in result["pairs"]} >= {("asha", "asha (2025)"), ("asha", "omar (2025)")}
    assert result["compared"] == 25  # the one that can't be read is left out


def test_two_earlier_submissions_are_never_paired(found):
    new = {p["name"] for p in NEW}
    assert all(p["a"] in new and p["b"] not in new for p in found[1]["pairs"])


def test_the_class_itself_does_not_change(found):
    main, _ = found
    assert run(NEW) == main


def test_how_the_work_is_split_changes_nothing(found):
    run(NEW)
    assert earlier(OLD, step=1000) == found[1]


def test_reasons_speak_of_both_classes_and_give_no_verdict(found):
    text = json.dumps(list(found[1]["details"].values()), ensure_ascii=False)
    assert "between the two classes" in text and "in this class" not in text
    assert "asha" not in text and "omar" not in text  # the page fills in the names
    assert not any(word in text.lower() for word in BANNED)


def test_an_unrelated_earlier_class_does_not_make_pairs_unusual():
    """Everyone wrote the same short program, last year too. Another class did something else."""
    same = [person(f"new{i}", {"a.py": SAMPLES["gcd"]["python"]}) for i in range(6)]
    last = [person(f"old{i}", {"a.py": SAMPLES["gcd"]["python"]}) for i in range(6)]
    other = [person(f"other{i}", {"a.py": UNRELATED}) for i in range(30)]
    run(same)
    classes = {**{p["name"]: 0 for p in last}, **{p["name"]: 1 for p in other}}
    assert earlier(last + other, classes)["pairs"] == []


def test_nothing_earlier_that_can_be_read(found):
    run(NEW)
    assert earlier([OLD[4]]) == {"compared": 0, "found": 0, "pairs": [], "details": {}}
