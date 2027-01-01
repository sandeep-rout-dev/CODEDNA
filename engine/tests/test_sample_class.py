"""The website's sample class is up to date and shows what it is meant to show."""

import importlib.util
import json
from pathlib import Path

WEB = Path(__file__).resolve().parents[2] / "web"
spec = importlib.util.spec_from_file_location("build_sample", WEB / "scripts" / "build_sample.py")
build_sample = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build_sample)


def test_sample_is_up_to_date():
    committed = (WEB / "public" / "sample.json").read_text(encoding="utf8")
    assert json.loads(committed) == json.loads(build_sample.text()), "run build_sample.py"


def test_sample_shows_what_it_should():
    result = build_sample.build()["result"]
    review = [(p["a"], p["b"]) for p in result["pairs"] if p["review"]]
    assert set(review[:3]) == {("asha", "bilal"), ("chitra", "dev"), ("esha", "farid")}
    # An honest coincidence, kept on purpose: both simply call built-in functions.
    assert review[3:] == [("gita", "ira")]
    assert list(result["failed"]) == ["nina"]
    assert len(result["details"]) == len(result["pairs"]) == 120


def test_sample_tests_find_one_rare_shared_mistake():
    tests = build_sample.build()["tests"]
    results = tests["results"]
    assert results["settings"] == tests["settings"] and results["complete"]
    ran = [s["name"] for s in results["students"]]
    assert ran == ["asha", "bilal", "chitra", "dev", "esha", "farid", "gita", "hari", "ira", "jai", "kiran", "leela",
                   "manoj", "omar", "priya", "ravi"]  # fmt: skip
    assert [(s["a"], s["b"]) for s in results["shared"]] == [("omar", "priya")]
    assert "which 2 of 16 programs gave" in results["shared"][0]["text"]
    passed = {s["name"]: s["passed"] for s in results["students"]}
    right = ["chitra", "dev", "gita", "hari", "ira", "jai", "kiran", "leela", "ravi"]
    assert {passed[name] for name in right} == {len(tests["settings"]["tests"])}
    assert set(results["notRun"]) == {"nina"}
