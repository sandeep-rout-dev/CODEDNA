import csv
import json

import pytest

from codedna import web
from codedna.cli import cell, main
from codedna.explain import BANNED

LOOP = """
def total(values):
    result = 0
    for v in values:
        if v > 10:
            result = result + v * 2
        else:
            result = result - 1
    print(result)
    return result
"""
JAVA = """
class T { static int total(int[] values) {
    int result = 0;
    for (int v : values) {
        if (v > 10) { result = result + v * 2; } else { result = result - 1; }
    }
    System.out.println(result);
    return result;
} }
"""
OTHER = """
import sys
names = {}
while True:
    line = sys.stdin.readline()
    if not line: break
    names[line.strip()] = len(line)
print(sorted(names))
"""


@pytest.fixture
def folder(tmp_path):
    work = tmp_path / "class"
    (work / "bilal" / "node_modules").mkdir(parents=True)
    (work / "asha.py").write_text(LOOP)
    (work / "bilal" / "T.java").write_text(JAVA)
    (work / "bilal" / "node_modules" / "x.js").write_text("var x = 1;")
    (work / "chitra.py").write_text(OTHER)
    (work / "notes.txt").write_text("not code")
    return work


def test_compare_gives_the_websites_score(folder, capsys):
    a, b = folder / "asha.py", folder / "bilal" / "T.java"
    assert main(["compare", str(a), str(b), "--json"]) == 0
    sides = [{"name": p.name, "submittedAt": None, "files": [{"path": p.name, "text": p.read_text()}]}
             for p in (a, b)]  # fmt: skip
    expected = json.loads(web.compare_pair(json.dumps({"a": sides[0], "b": sides[1]})))
    assert json.loads(capsys.readouterr().out)["score"] == expected["score"]


def test_compare_explains_itself_with_the_file_names(folder, capsys):
    assert main(["compare", str(folder / "asha.py"), str(folder / "bilal" / "T.java")]) == 0
    out = capsys.readouterr().out
    assert "asha.py" in out and "T.java" in out and "⟦" not in out
    assert not any(word in out.lower() for word in BANNED)


def test_two_files_with_the_same_name_are_told_apart(tmp_path, capsys):
    for who in ("asha", "bilal"):
        (tmp_path / who).mkdir()
        (tmp_path / who / "a.py").write_text(LOOP)
    assert main(["compare", str(tmp_path / "asha" / "a.py"), str(tmp_path / "bilal" / "a.py")]) == 0
    out = capsys.readouterr().out
    assert str(tmp_path / "asha" / "a.py") in out and str(tmp_path / "bilal" / "a.py") in out


def test_a_class_is_its_folders_and_loose_files(folder, capsys):
    assert main(["class", str(folder), "--json"]) == 0
    found = json.loads(capsys.readouterr().out)
    assert {n for p in found["pairs"] for n in (p["a"], p["b"])} == {"asha.py", "bilal", "chitra.py"}
    assert {found["pairs"][0]["a"], found["pairs"][0]["b"]} == {"asha.py", "bilal"}


def test_what_cannot_be_read_is_named_and_the_rest_is_compared(folder, capsys):
    (folder / "dev").mkdir()
    (folder / "dev" / "readme.md").write_text("hi")
    assert main(["class", str(folder)]) == 0
    captured = capsys.readouterr()
    assert "dev" in captured.err and "asha.py" in captured.out
    assert not any(word in captured.out.lower() for word in BANNED)


def test_the_spreadsheet_has_the_websites_columns(folder, tmp_path, capsys):
    (folder / "asha.py").rename(folder / "=asha, x.py")
    target = tmp_path / "out.csv"
    assert main(["class", str(folder), "--csv", str(target)]) == 0
    assert target.read_bytes().startswith(b"\xef\xbb\xbf")
    rows = list(csv.reader(target.open(encoding="utf-8-sig", newline="")))
    assert "evidence for a person to review" in rows[0][0]
    assert rows[1] == ["Submission A", "Submission B", "Score", "Stands out by", "Listed for review"]
    assert len(rows) == 5
    assert "'=asha, x.py" in {n for row in rows[2:] for n in row[:2]}


def test_starter_code_is_left_out(folder, tmp_path, capsys):
    starter = tmp_path / "starter"
    starter.mkdir()
    (starter / "s.py").write_text(LOOP)
    (folder / "esha.py").write_text(LOOP + "\nprint(1)\n")
    assert main(["class", str(folder), "--json"]) == 0
    before = json.loads(capsys.readouterr().out)["pairs"][0]["score"]
    assert main(["class", str(folder), "--json", "--starter", str(starter)]) == 0
    after = json.loads(capsys.readouterr().out)["pairs"][0]["score"]
    assert after < before


def test_old_encodings_are_read(tmp_path, capsys):
    (tmp_path / "a.py").write_bytes(("# é\n" + LOOP).encode("cp1252"))
    (tmp_path / "b.py").write_bytes(("# é\n" + LOOP).encode("utf-8-sig"))
    assert main(["compare", str(tmp_path / "a.py"), str(tmp_path / "b.py"), "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["score"] == pytest.approx(1)


@pytest.mark.parametrize("make", [
    lambda d: ["class", str(d / "missing")],
    lambda d: ["compare", str(d / "missing.py"), str(d / "asha.py")],
    lambda d: ["compare", str(d / "notes.txt"), str(d / "asha.py")],
    lambda d: ["class", str(d / "asha.py")],
    lambda d: ["class", str(d / "bilal" / "node_modules")],
    lambda d: ["class", str(d), "--starter", str(d / "missing")],
    lambda d: ["class", str(d), "--csv", str(d / "no" / "such" / "out.csv")],
])  # fmt: skip
def test_mistakes_get_a_plain_message(folder, capsys, make):
    assert main(make(folder)) == 2
    captured = capsys.readouterr()
    assert captured.err.startswith("codedna: ") and "Traceback" not in captured.err


@pytest.mark.parametrize("name", ["=1", "+1", "-1", "@x", "\tx", "  =1", "＝1"])
def test_names_cannot_be_formulas(name):
    assert cell(name).startswith("'")
