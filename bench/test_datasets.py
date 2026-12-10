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
