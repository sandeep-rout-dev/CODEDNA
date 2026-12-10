"""Item ids must be unique per file, or cached results leak between files."""

import os
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))
from datasets import conplag, cross_language, ir_plag

DATA = os.environ.get("CODEDNA_BENCH_DATA", "C:/Users/KIIT/codedna-bench-data")
pytestmark = pytest.mark.skipif(not Path(DATA).exists(), reason="benchmark data not downloaded")


@pytest.mark.parametrize("load", [ir_plag, cross_language, lambda d: conplag(d, 1) + conplag(d, 2)])
def test_each_id_belongs_to_exactly_one_file(load):
    files = {}
    for p in load(DATA):
        for item in (p.a, p.b):
            files.setdefault(item.id, set()).add(item.path.resolve().read_bytes())
    clashes = [i for i, contents in files.items() if len(contents) > 1]
    assert not clashes, clashes[:3]


def test_xlcost_pairs_are_balanced_and_parse():
    from datasets import xlcost

    pairs = xlcost(DATA, per_pair=20)
    assert sum(p.label for p in pairs) * 2 == len(pairs)
    assert all(p.a.language != p.b.language for p in pairs)
    files = {i.path: i.id for p in pairs for i in (p.a, p.b)}
    assert len(set(files.values())) == len(files)


def test_python_is_rebuilt_with_indentation():
    from datasets import _untokenise

    tokens = "def f ( a ) : NEW_LINE INDENT return a NEW_LINE DEDENT print ( f ( 1 ) ) NEW_LINE"
    assert _untokenise(tokens.split(), "python") == "def f ( a ) :\n    return a\nprint ( f ( 1 ) )\n"
