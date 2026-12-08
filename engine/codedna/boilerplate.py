"""Ignore starter code supplied by the teacher.

Matching is exact on source tokens (comments and layout ignored), so a student's own code
is never removed merely because it has the same *shape* as the template.
"""

from bisect import bisect_left
from itertools import accumulate

from .ir import Node

RUN = 10  # shortest run of identical tokens treated as starter code


class Coverage:
    """Answers "is every token between these bytes starter code?" in O(log n)."""

    def __init__(self, tokens, templates):
        words = [word for word, _, _ in tokens]
        covered = [False] * len(words)
        for template in templates:
            given = [word for word, _, _ in template]
            k = min(RUN, len(given))
            if k == 0:
                continue
            grams = {tuple(given[i : i + k]) for i in range(len(given) - k + 1)}
            for i in range(len(words) - k + 1):
                if tuple(words[i : i + k]) in grams:
                    covered[i : i + k] = [True] * k
        self.starts = [start for _, start, _ in tokens]
        self.fresh = [0, *accumulate(not c for c in covered)]

    def covers(self, start, end):
        lo, hi = bisect_left(self.starts, start), bisect_left(self.starts, end)
        return hi > lo and self.fresh[hi] == self.fresh[lo]


def strip_boilerplate(node: Node, coverage: Coverage) -> None:
    for child in node.children:
        strip_boilerplate(child, coverage)
    if node.kind not in ("PROGRAM", "BLOCK"):
        return
    kept = []
    for s in node.children:
        if coverage.covers(s.start_byte, s.end_byte):
            continue
        if s.kind == "FUNC" and coverage.covers(s.start_byte, s.children[-1].start_byte):
            kept += s.children[-1].children  # given signature, student's own body
        else:
            kept.append(s)
    node.children = kept
